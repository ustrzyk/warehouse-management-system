namespace Warehouse.Domain.Enums;

public enum UserAuditEventType
{
    UserCreated = 1,
    RoleChanged = 2,
    AccountActivated = 3,
    AccountDeactivated = 4,
    PasswordReset = 5,
    AccountUnlocked = 6,
    SessionsRevoked = 7
}
