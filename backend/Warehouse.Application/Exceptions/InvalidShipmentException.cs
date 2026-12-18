using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam, gdy wysyłki nie można utworzyć lub nadać w obecnym stanie.
public sealed class InvalidShipmentException : Exception
{
    public InvalidShipmentException(string message)
        : base(message)
    {
    }
}
