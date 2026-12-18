using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam, gdy ktoś inny zmienił przyjęcie w trakcie mojej operacji.
public sealed class ConcurrentGoodsReceiptModificationException
    : Exception
{
    public ConcurrentGoodsReceiptModificationException(
        Exception? innerException = null)
        : base(
            "Dokument zostal zmieniony przez inna operacje. " +
            "Pobierz aktualne dane i sprobuj ponownie.",
            innerException)
    {
    }
}
