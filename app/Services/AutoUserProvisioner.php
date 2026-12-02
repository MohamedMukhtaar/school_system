<?php

namespace App\Services;

use App\Enums\UserStatus;
use App\Enums\UserType;
use App\Models\Responsible;
use App\Models\Staff;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

/**
 * Creates the portal-login record that belongs to a teacher, student, or parent.
 *
 * Accounts begin inactive deliberately: an administrator sets a private password
 * and activates the account before its owner can sign in. This avoids a shared or
 * predictable default password being assigned to children, parents, or teachers.
 */
class AutoUserProvisioner
{
    /** @var array<string, Role> */
    private array $roles = [];

    public function forStaff(Staff $staff): ?User
    {
        if ($staff->staff_type !== 'teacher') {
            return null;
        }

        return $this->create(
            $staff,
            'teacher',
            'teacher',
            trim("{$staff->first_name} {$staff->last_name}"),
            $staff->phone,
            $staff->photo,
        );
    }

    public function forStudent(Student $student): ?User
    {
        return $this->create(
            $student,
            'student',
            'student',
            trim("{$student->first_name} {$student->last_name}"),
            $student->phone,
            $student->photo,
        );
    }

    public function forResponsible(Responsible $responsible): ?User
    {
        return $this->create(
            $responsible,
            'parent',
            'parent',
            $responsible->name,
            $responsible->phone1,
            null,
        );
    }

    /** Generate one account for every already-existing teacher, student, and parent. */
    public function provisionMissing(): array
    {
        $created = ['teachers' => 0, 'students' => 0, 'parents' => 0];

        Staff::withoutBranchScope()->where('staff_type', 'teacher')->whereNull('user_id')
            ->orderBy('id')->each(function (Staff $staff) use (&$created) {
                if ($this->forStaff($staff)) $created['teachers']++;
            });
        Student::withoutBranchScope()->whereNull('user_id')->orderBy('id')
            ->each(function (Student $student) use (&$created) {
                if ($this->forStudent($student)) $created['students']++;
            });
        Responsible::withoutBranchScope()->whereNull('user_id')->orderBy('id')
            ->each(function (Responsible $responsible) use (&$created) {
                if ($this->forResponsible($responsible)) $created['parents']++;
            });

        return $created;
    }

    /** Rename only the old long identities created by this service. */
    public function refreshLegacyIdentities(): int
    {
        $updated = 0;

        Staff::withoutBranchScope()->where('staff_type', 'teacher')->whereNotNull('user_id')
            ->orderBy('id')->each(function (Staff $staff) use (&$updated) {
                $user = User::withTrashed()->find($staff->user_id);
                if ($user && $this->refreshLegacyGeneratedIdentity(
                    $user,
                    'teacher',
                    trim("{$staff->first_name} {$staff->last_name}"),
                    $staff->phone,
                    (int) $staff->id,
                )) $updated++;
            });

        Student::withoutBranchScope()->whereNotNull('user_id')->orderBy('id')
            ->each(function (Student $student) use (&$updated) {
                $user = User::withTrashed()->find($student->user_id);
                if ($user && $this->refreshLegacyGeneratedIdentity(
                    $user,
                    'student',
                    trim("{$student->first_name} {$student->last_name}"),
                    $student->phone,
                    (int) $student->id,
                )) $updated++;
            });

        Responsible::withoutBranchScope()->whereNotNull('user_id')->orderBy('id')
            ->each(function (Responsible $responsible) use (&$updated) {
                $user = User::withTrashed()->find($responsible->user_id);
                if ($user && $this->refreshLegacyGeneratedIdentity(
                    $user,
                    'parent',
                    $responsible->name,
                    $responsible->phone1,
                    (int) $responsible->id,
                )) $updated++;
            });

        return $updated;
    }

    private function create(
        Model $owner,
        string $roleName,
        string $prefix,
        string $name,
        ?string $phone,
        ?string $photo,
    ): ?User {
        $existingUser = $owner->getAttribute('user_id')
            ? User::withTrashed()->find($owner->getAttribute('user_id'))
            : null;

        if ($existingUser) {
            $this->refreshLegacyGeneratedIdentity($existingUser, $prefix, $name, $phone, (int) $owner->getKey());
            return null;
        }

        $role = $this->role($roleName);
        $username = $this->nextUsername($name, $phone, $prefix, (int) $owner->getKey());
        $branchId = $owner->getAttribute('branch_id');

        $user = User::create([
            'branch_id' => $branchId,
            'name' => $name ?: ucfirst($roleName),
            'username' => $username,
            'email' => "{$username}@accounts.almasal.school",
            // A private random password is replaced by the administrator before activation.
            'password' => Hash::make(Str::random(48)),
            'user_type' => UserType::USER,
            'phone' => $phone,
            'profile_image' => $photo,
            'status' => UserStatus::INACTIVE,
        ]);
        $user->assignRole($role);

        if ($branchId) {
            $user->branches()->syncWithoutDetaching([
                $branchId => [
                    'role_id' => $role->id,
                    'is_primary' => true,
                    'joined_at' => now()->toDateString(),
                ],
            ]);
        }

        $owner->forceFill(['user_id' => $user->id])->save();

        return $user;
    }

    private function role(string $name): Role
    {
        return $this->roles[$name] ??= Role::firstOrCreate([
            'name' => $name,
            'guard_name' => 'web',
        ]);
    }

    /**
     * A portal identity should be easy for a person to recognise and type.
     *
     * Examples: "Ayaan Cabdi" with 0611662984 becomes ayaan-cabdi-2984.
     * When a phone number is unavailable, the owner record id supplies a short,
     * stable numeric ending instead.  The collision loop protects people who
     * share a name or household phone number.
     */
    private function nextUsername(string $name, ?string $phone, string $prefix, int $ownerId, ?int $exceptUserId = null): string
    {
        $namePart = Str::slug($name);
        $digits = preg_replace('/\D+/', '', (string) $phone) ?: '';
        $number = strlen($digits) >= 4
            ? substr($digits, -4)
            : str_pad((string) $ownerId, 4, '0', STR_PAD_LEFT);
        $base = Str::limit($namePart ?: $prefix, 88 - strlen($number), '');
        $base = trim("{$base}-{$number}", '-');
        $candidate = $base;
        $suffix = 2;

        while (User::withTrashed()->where(function ($query) use ($candidate) {
                $query->where('username', $candidate)
                    ->orWhere('email', "{$candidate}@accounts.almasal.school");
            })
            ->when($exceptUserId, fn ($query) => $query->where('id', '!=', $exceptUserId))
            ->exists()) {
            $candidate = Str::limit($base, 94 - strlen((string) $suffix), '') . "-{$suffix}";
            $suffix++;
        }

        return $candidate;
    }

    /**
     * Update only the old machine-style identities made by this service.
     * A custom username or email chosen by an administrator is never replaced.
     */
    private function refreshLegacyGeneratedIdentity(User $user, string $prefix, string $name, ?string $phone, int $ownerId): bool
    {
        $oldUsername = (string) $user->username;
        $oldEmail = (string) $user->email;
        $generatedEmail = "{$oldUsername}@accounts.almasal.school";

        if (! Str::startsWith($oldUsername, "{$prefix}-") || $oldEmail !== $generatedEmail) {
            return false;
        }

        $username = $this->nextUsername($name, $phone, $prefix, $ownerId, $user->id);
        $user->forceFill([
            'username' => $username,
            'email' => "{$username}@accounts.almasal.school",
        ])->save();

        return true;
    }
}
