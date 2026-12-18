using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam, gdy operacja na strefie jest niedozwolona.
public sealed class InvalidWarehouseZoneException : Exception
{
    public InvalidWarehouseZoneException(string message)
        : base(message)
    {
    }
}
