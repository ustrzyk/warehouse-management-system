namespace Warehouse.Api.Authentication;

// Oznaczam akcje dostępne mimo wymuszonej zmiany hasła.
[AttributeUsage(
    AttributeTargets.Method,
    AllowMultiple = false,
    Inherited = true)]
public sealed class AllowPasswordChangeRequiredAttribute
    : Attribute
{
}
