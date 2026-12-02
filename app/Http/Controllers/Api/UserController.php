<?php

namespace App\Http\Controllers\Api;

use App\Services\AutoUserProvisioner;
use App\Models\User;
use App\Models\Staff;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class UserController extends BaseController
{
    protected $model = User::class;

    protected $searchableFields = ['name', 'email', 'username'];

    protected $sortableFields = ['id', 'name', 'email', 'created_at', 'updated_at'];

    protected $relationships = [
        'roles',
        'staff:id,user_id,staff_no,first_name,last_name,email,staff_type',
        'student:id,user_id,admission_no,first_name,last_name',
        'responsible:id,user_id,name,phone1',
    ];

    protected $validationRules = [
        'store' => [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'username' => 'required|string|min:3|max:100|regex:/^[a-z0-9._-]+$/|unique:users',
            'password' => 'required|string|min:8|confirmed',
            'user_type' => 'in:user,admin',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string|max:500',
            'profile_image' => 'nullable|string|max:255',
            'status' => 'sometimes|in:active,inactive,suspended',
            "role_id" => "required|exists:roles,id",
            'linked_staff_id' => 'nullable|integer|exists:staff,id'
        ],
        'update' => [
            'name' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|required|string|email|max:255|unique:users,email',
            'username' => 'sometimes|required|string|min:3|max:100|regex:/^[a-z0-9._-]+$/|unique:users,username',
            'password' => 'sometimes|required|string|min:8|confirmed',
            'user_type' => 'sometimes|in:user,admin',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string|max:500',
            'profile_image' => 'nullable|string|max:255',
            'status' => 'sometimes|in:active,inactive,suspended',
            'role_id' => 'sometimes|required|exists:roles,id',
            'linked_staff_id' => 'nullable|integer|exists:staff,id'
        ]
    ];

    /** Users are grouped by the real person record, not just a label in the UI. */
    public function index(Request $request)
    {
        $category = $request->string('category', 'all')->lower()->value();
        abort_unless(in_array($category, ['all', 'teachers', 'students', 'parents', 'finance', 'others'], true), 422, 'Invalid user category.');

        $query = User::query();
        $hasRole = static fn ($query, array $roles) => $query->whereIn('name', $roles);

        match ($category) {
            'teachers' => $query->where(function ($users) use ($hasRole) {
                $users->whereHas('roles', fn ($roles) => $hasRole($roles, ['teacher']))
                    ->orWhereHas('staff', fn ($staff) => $staff->where('staff_type', 'teacher'));
            }),
            'students' => $query->whereHas('student'),
            'parents' => $query->whereHas('responsible'),
            'finance' => $query->where(function ($users) use ($hasRole) {
                $users->whereHas('roles', fn ($roles) => $hasRole($roles, ['finance', 'accountant']))
                    ->orWhereHas('staff', fn ($staff) => $staff->where('staff_type', 'accountant'));
            }),
            'others' => $query
                ->whereDoesntHave('student')
                ->whereDoesntHave('responsible')
                ->whereDoesntHave('roles', fn ($roles) => $hasRole($roles, ['teacher', 'finance', 'accountant']))
                ->whereDoesntHave('staff', fn ($staff) => $staff->whereIn('staff_type', ['teacher', 'accountant'])),
            default => null,
        };

        $query = $this->applyApiFilters($query, $request, $this->searchableFields, $this->sortableFields, $this->defaultSortField, $this->defaultSortDirection)
            ->with($this->relationships);

        return $this->paginateResponse($query, $request);
    }

    /**
     * Override store method to handle role assignment
     */
    public function store(Request $request)
    {
        $this->hydrateTeacherIdentity($request);
        $this->normalizeLoginIdentity($request);
        // Custom validation with unique email check
        $validated = $request->validate($this->validationRules['store']);

        // Hash password if provided
        if (isset($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        }

        // Create the user, not including role_id
        $userData = Arr::except($validated, ['role_id', 'linked_staff_id']);
        $user = $this->model::create($userData);

        // Assign role using Spatie's permission system
        if (isset($validated['role_id'])) {
            $role = Role::find($validated['role_id']);
            if ($role) {
                $user->assignRole($role->name);
            }
        }
        $this->linkStaff($user, $validated, $request->has('linked_staff_id'));

        // Load relationships for response
        if (!empty($this->relationships)) {
            $user->load($this->relationships);
        }

        return $this->createdResponse($user);
    }

    /** Create inactive portal users for existing teachers, students and parents that were added before this feature. */
    public function provisionMissing()
    {
        $result = DB::transaction(function () {
            $provisioner = app(AutoUserProvisioner::class);

            return [
                'created' => $provisioner->provisionMissing(),
                'renamed' => $provisioner->refreshLegacyIdentities(),
            ];
        });
        $counts = $result['created'];
        $total = array_sum($counts);
        $renamed = $result['renamed'];

        if ($total || $renamed) {
            $message = $total
                ? "Created {$total} inactive account(s)."
                : 'Portal accounts are already available.';
            if ($renamed) $message .= " Updated {$renamed} legacy login name(s) to the name-and-number format.";
            $message .= ' Reset each password, then activate the account when it is ready to use.';

            return $this->successResponse($result, $message);
        }

        return $this->successResponse($result, 'Every teacher, student and parent already has a user account with a current login name.');
    }

    /**
     * Override update method to handle role assignment and unique email validation
     */
    public function update(Request $request, $id)
    {
        $user = $this->model::find($id);
        if (!$user) {
            return $this->notFoundResponse();
        }

        $this->hydrateTeacherIdentity($request);
        if ($request->hasAny(['email', 'username'])) {
            $this->normalizeLoginIdentity($request, $user);
        }

        // Custom validation rules for update with proper unique check
        $rules = $this->validationRules['update'];
        if ($request->has('email')) {
            $rules['email'] = 'sometimes|required|string|email|max:255|unique:users,email,' . $id;
        }
        if ($request->has('username')) {
            $rules['username'] = 'sometimes|required|string|min:3|max:100|regex:/^[a-z0-9._-]+$/|unique:users,username,' . $id;
        }

        $validated = $request->validate($rules);

        abort_if(
            array_key_exists('status', $validated)
                && $validated['status'] !== 'active'
                && (int) $request->user()->id === (int) $user->id,
            422,
            'You cannot deactivate your own account.'
        );

        // Hash password if provided
        if (isset($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        }

        // Update the user, not including role_id
        $userData = Arr::except($validated, ['role_id', 'linked_staff_id']);
        $user->update($userData);

        // Closing an account also revokes already-issued Sanctum tokens immediately.
        if (array_key_exists('status', $validated) && $validated['status'] !== 'active') {
            $user->tokens()->delete();
        }

        // Handle role assignment if role_id is provided
        if (isset($validated['role_id'])) {
            $role = Role::find($validated['role_id']);
            if ($role) {
                // Remove all current roles and assign the new one
                $user->syncRoles([$role->name]);
            }
        }
        $this->linkStaff($user, $validated, $request->has('linked_staff_id'));

        // Load relationships for response
        if (!empty($this->relationships)) {
            $user->load($this->relationships);
        }

        return $this->successResponse($user, 'User updated successfully');
    }

    private function linkStaff(User $user, array $validated, bool $explicit): void
    {
        if ($explicit) {
            $staffId = $validated['linked_staff_id'] ?? null;
            $staff = $staffId ? Staff::where('staff_type', 'teacher')->findOrFail($staffId) : null;
            abort_if($staff?->user_id && (int) $staff->user_id !== (int) $user->id, 422, 'This teacher is already linked to another user account.');
            Staff::where('user_id', $user->id)->when($staffId, fn ($query) => $query->where('id', '!=', $staffId))->update(['user_id' => null]);
            if ($staffId) {
                $staff->update(['user_id' => $user->id]);
                $user->update(['branch_id' => $staff->branch_id]);
                $user->branches()->syncWithoutDetaching([
                    $staff->branch_id => ['is_primary' => true, 'joined_at' => now()->toDateString()],
                ]);
            }
            return;
        }
        $staff = Staff::whereNull('user_id')->whereRaw('LOWER(email) = ?', [strtolower($user->email)])->first();
        if ($staff) {
            $staff->update(['user_id' => $user->id]);
            $user->update(['branch_id' => $staff->branch_id]);
            $user->branches()->syncWithoutDetaching([
                $staff->branch_id => ['is_primary' => true, 'joined_at' => now()->toDateString()],
            ]);
        }
    }

    /** Accept an email address, a username, or both for manually managed accounts. */
    private function normalizeLoginIdentity(Request $request, ?User $existing = null): void
    {
        $rawEmail = trim((string) $request->input('email', ''));
        $rawUsername = strtolower(trim((string) $request->input('username', '')));
        if ($rawEmail === '' && $rawUsername === '') {
            abort(422, 'Enter an email address, a username, or both.');
        }
        if ($rawEmail !== '' && ! filter_var($rawEmail, FILTER_VALIDATE_EMAIL)) {
            abort(422, 'Enter a valid email address. Use the Username field for a login name.');
        }
        if ($rawUsername !== '') {
            abort_unless((bool) preg_match('/^[a-z0-9._-]{3,100}$/', $rawUsername), 422,
                'Username may contain letters, numbers, dots, underscores and hyphens only.');
        }

        $username = $rawUsername ?: $this->availableUsername(Str::before(strtolower($rawEmail), '@'), $existing);
        $email = strtolower($rawEmail ?: "{$username}@accounts.almasal.school");
        $emailTaken = User::withTrashed()->where('email', $email)
            ->when($existing, fn ($query) => $query->where('id', '!=', $existing->id))->exists();
        $usernameTaken = User::withTrashed()->where('username', $username)
            ->when($existing, fn ($query) => $query->where('id', '!=', $existing->id))->exists();
        abort_if($emailTaken, 422, 'This email address is already in use.');
        abort_if($usernameTaken, 422, 'This username is already in use.');

        $request->merge(['email' => $email, 'username' => $username]);
    }

    private function availableUsername(string $value, ?User $existing = null): string
    {
        $base = strtolower(trim((string) preg_replace('/[^a-z0-9._-]+/i', '-', $value), '-._'));
        $base = Str::limit($base ?: 'user', 94, '');
        $candidate = $base;
        $suffix = 2;
        while (User::withTrashed()->where('username', $candidate)
            ->when($existing, fn ($query) => $query->where('id', '!=', $existing->id))->exists()) {
            $candidate = Str::limit($base, 94 - strlen((string) $suffix), '') . "-{$suffix}";
            $suffix++;
        }
        return $candidate;
    }

    /** A teacher login reuses the staff identity instead of duplicating editable person data. */
    private function hydrateTeacherIdentity(Request $request): void
    {
        $role = $request->filled('role_id') ? Role::find($request->input('role_id')) : null;
        if (! $role || strtolower($role->name) !== 'teacher') return;

        $request->validate(['linked_staff_id' => 'required|integer|exists:staff,id']);
        $staff = Staff::where('staff_type', 'teacher')->findOrFail($request->integer('linked_staff_id'));
        $staffName = trim($staff->first_name . ' ' . $staff->last_name);
        $name = $staffName ?: trim((string) $request->input('name'));
        $email = $staff->email ?: trim((string) $request->input('email'));
        $phone = $staff->phone ?: $request->input('phone');
        $photo = $staff->photo ?: $request->input('profile_image');

        abort_unless($name, 422, 'Enter the teacher full name.');
        abort_unless($email && filter_var($email, FILTER_VALIDATE_EMAIL), 422, 'Enter a valid email address for this teacher login.');
        abort_unless($phone, 422, 'Enter the teacher phone number.');

        // Complete only missing staff data. Existing teacher values remain the
        // source of truth and cannot be replaced from the user-account form.
        $staffUpdates = [];
        if (! $staff->email) $staffUpdates['email'] = $email;
        if (! $staff->phone && $phone) $staffUpdates['phone'] = $phone;
        if (! $staff->photo && $photo) $staffUpdates['photo'] = $photo;
        if (! $staffName) {
            $parts = preg_split('/\s+/', $name, 2);
            $staffUpdates['first_name'] = $parts[0];
            $staffUpdates['last_name'] = $parts[1] ?? '';
        }
        if ($staffUpdates) $staff->update($staffUpdates);

        $request->merge([
            'name' => $name,
            'email' => $email,
            'phone' => $phone,
            'profile_image' => $photo,
        ]);
    }
}
