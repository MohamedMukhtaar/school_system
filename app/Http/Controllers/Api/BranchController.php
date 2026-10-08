<?php

namespace App\Http\Controllers\Api;

use App\Models\Branch;
use App\Models\User;
use App\Support\CurrentBranch;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Branches (multi-branch): list / switch / manage, and which users can open each branch. */
class BranchController extends BaseController
{
    protected $model = Branch::class;
    protected $searchableFields = ['name', 'code', 'phone', 'email'];
    protected $sortableFields = ['id', 'name', 'code', 'status', 'created_at'];
    protected $defaultSortField = 'name';
    protected $defaultSortDirection = 'asc';
    protected $relationships = ['address', 'managerStaff:id,first_name,last_name'];

    /** Branches the signed-in user can open (all for "view all branches"). */
    public function index(Request $request)
    {
        $query = Branch::query()->whereIn('id', $request->user()->accessibleBranchIds())->with($this->relationships);
        $query = $this->applyApiFilters($query, $request, $this->searchableFields, $this->sortableFields, $this->defaultSortField, $this->defaultSortDirection);
        return $this->successResponse($query->get(), 'Branches retrieved successfully');
    }

    /** The branch this request works in, with its current academic year. */
    public function current()
    {
        $current = app(CurrentBranch::class);
        return $this->successResponse([
            'all' => $current->isAll(),
            'branch' => $current->get()?->load('currentAcademicYear'),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules());
        $branch = Branch::create($data);
        $request->user()->branches()->syncWithoutDetaching([$branch->id => ['joined_at' => now()->toDateString()]]);
        // a new branch starts with the current academic year, levels, fee types, accounts and the grading scale
        app(CurrentBranch::class)->within($branch, fn () => (new \Database\Seeders\SchoolSeeder)->seedBranch($branch));
        $this->logActivity('Branch was created', $branch, ['attributes' => $branch->getAttributes()], 'created');
        return $this->createdResponse($branch);
    }

    public function update(Request $request, $id)
    {
        $branch = Branch::findOrFail($id);
        $data = $request->validate($this->rules($branch->id));
        $old = $branch->getOriginal();
        $branch->update($data);
        $this->logActivity('Branch was updated', $branch, ['old' => $old, 'attributes' => $branch->getAttributes()], 'updated');
        return $this->successResponse($branch, 'Branch updated successfully');
    }

    public function destroy($id)
    {
        $branch = Branch::findOrFail($id);
        if (Branch::count() <= 1) {
            return $this->errorResponse('The last branch cannot be removed.', [], 422);
        }
        $branch->update(['status' => 'inactive']);
        $branch->delete();
        $this->logActivity('Branch was deleted', $branch, ['old' => $branch->getOriginal()], 'deleted');
        return $this->noContentResponse('Branch deleted successfully');
    }

    /** Users who can open this branch. */
    public function users($id)
    {
        $branch = Branch::findOrFail($id);
        return $this->successResponse($branch->users()->get(['users.id', 'users.name', 'users.email']));
    }

    /** Give a user access to a branch (optionally with a branch role / as their default branch). */
    public function attachUser(Request $request, $id)
    {
        $branch = Branch::findOrFail($id);
        $data = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'role_id' => ['nullable', 'exists:roles,id'],
            'is_primary' => ['boolean'],
        ]);
        $user = User::findOrFail($data['user_id']);
        $user->branches()->syncWithoutDetaching([$branch->id => [
            'role_id' => $data['role_id'] ?? null,
            'is_primary' => $data['is_primary'] ?? false,
            'joined_at' => now()->toDateString(),
        ]]);
        if (! empty($data['is_primary']) || ! $user->branch_id) {
            $user->update(['branch_id' => $branch->id]);
        }
        return $this->successResponse($branch->users()->get(['users.id', 'users.name', 'users.email']), 'Access granted');
    }

    public function detachUser($id, $userId)
    {
        $user = User::findOrFail($userId);
        $user->branches()->detach($id);
        if ((int) $user->branch_id === (int) $id) {
            $user->update(['branch_id' => $user->branches()->value('branches.id')]);
        }
        return $this->noContentResponse('Access removed');
    }

    private function rules(?int $id = null): array
    {
        return [
            'name' => ['required', 'string', 'max:150'],
            'code' => ['required', 'string', 'max:50', Rule::unique('branches', 'code')->ignore($id)],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'organization_id' => ['nullable', 'exists:organizations,id'],
            'address_id' => ['nullable', 'exists:addresses,id'],
            'manager_staff_id' => ['nullable', 'exists:staff,id'],
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
        ];
    }
}
