namespace Warehouse.Api.Authentication;

[AttributeUsage(
    AttributeTargets.Method,
    AllowMultiple = false,
    Inherited = true)]
public sealed class AllowPasswordChangeRequiredAttribute
    : Attribute
{
}
