<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Level;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class MissingBatchResource extends Model
{
    protected $table = 'table_that_does_not_exist';
}

class ApiWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function test_public_self_registration_endpoints_are_not_exposed(): void
    {
        $this->postJson('/api/v1/auth/register')->assertNotFound();
        $this->postJson('/api/v1/auth/verify')->assertNotFound();
        $this->postJson('/api/v1/auth/resend-verification')->assertNotFound();
    }

    public function test_logs_require_authentication_and_the_logs_permission(): void
    {
        $this->getJson('/api/v1/school/activity')->assertUnauthorized();

        [$user, $branch] = $this->schoolUser([]);
        Sanctum::actingAs($user);
        $this->withHeader('X-Branch-Id', (string) $branch->id)
            ->getJson('/api/v1/school/activity')->assertForbidden();

        $user->givePermissionTo(Permission::create(['name' => 'view logs', 'guard_name' => 'web']));
        $this->withHeader('X-Branch-Id', (string) $branch->id)
            ->getJson('/api/v1/school/activity')->assertOk();
    }

    public function test_one_failed_batch_resource_does_not_discard_successful_resources(): void
    {
        [$user, $branch] = $this->schoolUser(['view levels', 'view broken resource']);
        Level::create(['branch_id' => $branch->id, 'name' => 'Grade 6', 'order_no' => 6]);

        config()->set('school.resources.broken-resource', [
            'model' => MissingBatchResource::class,
            'permission' => 'broken resource',
        ]);

        Sanctum::actingAs($user);
        $response = $this->withHeader('X-Branch-Id', (string) $branch->id)
            ->postJson('/api/v1/school/batch', ['requests' => [
                ['resource' => 'levels', 'key' => 'levels'],
                ['resource' => 'broken-resource', 'key' => 'broken'],
            ]]);

        $response->assertOk()
            ->assertJsonPath('data.levels.0.name', 'Grade 6')
            ->assertJsonPath('data.broken', [])
            ->assertJsonPath('errors.broken', 'This resource could not be loaded.');
    }

    public function test_level_crud_works_through_the_authenticated_branch_api(): void
    {
        [$user, $branch] = $this->schoolUser([
            'view levels', 'create levels', 'edit levels', 'delete levels',
        ]);
        Sanctum::actingAs($user);
        $headers = ['X-Branch-Id' => (string) $branch->id];

        $created = $this->withHeaders($headers)->postJson('/api/v1/school/levels', [
            'name' => 'Grade 7',
            'order_no' => 7,
        ])->assertCreated()->json('data');

        $this->withHeaders($headers)->patchJson('/api/v1/school/levels/' . $created['id'], [
            'name' => 'Grade Seven',
            'order_no' => 7,
        ])->assertOk()->assertJsonPath('data.name', 'Grade Seven');

        $this->withHeaders($headers)->getJson('/api/v1/school/levels?all=1')
            ->assertOk()->assertJsonPath('data.0.name', 'Grade Seven');

        $this->withHeaders($headers)->deleteJson('/api/v1/school/levels/' . $created['id'])
            ->assertNoContent();
        $this->assertDatabaseMissing('levels', ['id' => $created['id']]);
    }

    private function schoolUser(array $permissions): array
    {
        $branch = Branch::create([
            'name' => 'API Test Branch',
            'code' => 'API-TEST',
            'status' => 'active',
        ]);
        $user = User::factory()->create([
            'branch_id' => $branch->id,
            'status' => 'active',
            'user_type' => 'admin',
        ]);
        foreach ($permissions as $name) {
            Permission::findOrCreate($name, 'web');
        }
        $user->givePermissionTo($permissions);

        return [$user, $branch];
    }
}
