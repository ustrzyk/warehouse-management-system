using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam, gdy zamówienie albo paleta zmieniły się w trakcie pobrania.
public sealed class ConcurrentPickingOperationException : Exception
{
    public ConcurrentPickingOperationException(
        Exception innerException)
        : base(
            "Dane zamowienia lub palety zmienily sie podczas " +
            "kompletacji. Odczytaj je ponownie i powtorz operacje.",
            innerException)
    {
    }
}
