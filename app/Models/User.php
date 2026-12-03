<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;

use App\Enums\UserStatus;
use App\Enums\UserType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable, SoftDeletes, HasRoles, HasApiTokens;

    /** A deleted account must never keep an active API session. */
    protected static function booted(): void
    {
        static::deleting(function (self $user): void {
            $user->tokens()->delete();
        });
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'branch_id',
        'name',
        'username',
        'email',
        'password',
        'lock_pin',
        'lock_uses_login_password',
        'user_type',
        'phone',
        'address',
        'profile_image',
        'reset_code',
        'email_verification_code',
        'email_verification_expires_at',
        'fcm_token',
        'provider',
        'status',
        'last_login_at',
        'preferences',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'lock_pin',
        'remember_token',
        'reset_code',
        'email_verification_code',
        'email_verification_expires_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'email_verification_expires_at' => 'datetime',
            'last_login_at' => 'datetime',
            'preferences' => 'array',
            'password' => 'hashed',
            'lock_pin' => 'hashed',
            'lock_uses_login_password' => 'boolean',
            'status' => UserStatus::class,
            'user_type' => UserType::class,
        ];
    }

    /**
     * Get the role that owns the user.
     */
    public function role()
    {
        return $this->belongsTo(Role::class);
    }

    /** Default branch opened after login (schema users.branch_id). */
    public function branch()
    {
        return $this->belongsTo(Branch::class);
    }

    /** Branches this user may open, with the role held there (schema user_branch). */
    public function branches()
    {
        return $this->belongsToMany(Branch::class, 'user_branch')
            ->withPivot(['role_id', 'is_primary', 'joined_at'])
            ->withTimestamps();
    }

    /** Staff / student / parent records linked to this login. */
    public function staff()
    {
        return $this->hasOne(Staff::class);
    }

    public function student()
    {
        return $this->hasOne(Student::class);
    }

    public function responsible()
    {
        return $this->hasOne(Responsible::class);
    }

    public function notificationsList()
    {
        return $this->hasMany(UserNotification::class);
    }

    public function canAccessBranch(int $branchId): bool
    {
        if ($this->can('view all branches')) {
            return true;
        }
        return (int) $this->branch_id === $branchId || $this->branches()->where('branches.id', $branchId)->exists();
    }

    /** Ids of every branch the user may open. */
    public function accessibleBranchIds(): array
    {
        if ($this->can('view all branches')) {
            return Branch::pluck('id')->all();
        }
        return $this->branches()->pluck('branches.id')->push($this->branch_id)->filter()->unique()->values()->all();
    }
}
