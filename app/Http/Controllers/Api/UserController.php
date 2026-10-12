<?php

namespace App\Http\Controllers\Api;

use App\Models\User;
use App\Models\Staff;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Role;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Arr;

class UserController extends BaseController
{
    protected $model = User::class;

    protected $searchableFields = ['name', 'email'];

    protected $sortableFields = ['id', 'name', 'email', 'created_at', 'updated_at'];

    protected $relationships = ['roles', 'staff:id,user_id,staff_no,first_name,last_name,email,staff_type'];

    protected $validationRules = [
        'store' => [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
            'user_type' => 'in:user,admin',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string|max:500',
            'profile_image' => 'nullable|string|max:255',
            "role_id" => "required|exists:roles,id",
            'linked_staff_id' => 'nullable|integer|exists:staff,id'
        ],
        'update' => [
            'name' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|required|string|email|max:255|unique:users,email',
            'password' => 'sometimes|required|string|min:8|confirmed',
            'user_type' => 'sometimes|in:user,admin',
            'phone' => 'nullable|string|max:20',
            'address' => 'nullable|string|max:500',
            'profile_image' => 'nullable|string|max:255',
            'status' => 'sometimes|in:active,inactive',
            'role_id' => 'sometimes|required|exists:roles,id',
            'linked_staff_id' => 'nullable|integer|exists:staff,id'
        ]
    ];

    /**
     * Override store method to handle role assignment
     */
    public function store(Request $request)
    {
        $this->hydrateTeacherIdentity($request);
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

        // Custom validation rules for update with proper unique check
        $rules = $this->validationRules['update'];
        if ($request->has('email')) {
            $rules['email'] = 'sometimes|required|string|email|max:255|unique:users,email,' . $id;
        }

        $validated = $request->validate($rules);

        // Hash password if provided
        if (isset($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        }

        // Update the user, not including role_id
        $userData = Arr::except($validated, ['role_id', 'linked_staff_id']);
        $user->update($userData);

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
