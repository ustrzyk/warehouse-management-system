namespace Warehouse.Domain.Enums;

// Rodzaje zdarzeń, które odkładam w historii palety.
public enum LogisticUnitEventType
{
    Created = 0,
    Received = 1,
    Stored = 2,
    Moved = 3,
    Picked = 4,
    Shipped = 5
}