
namespace Warehouse.Application.Exceptions;

// Zgłaszam konflikt współbieżności przy zapisie zmian palety.
public sealed class ConcurrentLogisticUnitModificationException
    : Exception
{
    public ConcurrentLogisticUnitModificationException(
        Exception? innerException = null)
        : base(
            "Paleta zostala zmieniona przez inna operacje. " +
            "Odczytaj aktualne dane i sprobuj ponownie.",
            innerException)
    {
    }
}
