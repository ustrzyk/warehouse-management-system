using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Sygnalizuję, że wysyłkę lub zamówienie zmieniła równolegle inna operacja.
public sealed class ConcurrentShipmentModificationException : Exception
{
    public ConcurrentShipmentModificationException(Exception innerException)
        : base(
            "Wysylka lub zamowienie zostaly zmienione przez inna operacje.",
            innerException)
    {
    }
}
