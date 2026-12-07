namespace Warehouse.Domain.Enums;

public enum UserAuditEventType
{
    UserCreated = 1,
    RoleChanged = 2,
    AccountActivated = 3,
    AccountDeactivated = 4,
    PasswordReset = 5,
    AccountUnlocked = 6,
    SessionsRevoked = 7,

    LoginSucceeded = 8,
    LoginFailed = 9,
    LoginBlocked = 10,
    AccountLocked = 11,
    PasswordChanged = 12,
    PasswordChangeFailed = 13
}
