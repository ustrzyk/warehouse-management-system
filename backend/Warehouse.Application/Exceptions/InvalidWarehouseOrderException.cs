using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam niepoprawne dane lub niedozwolony stan zamówienia.
public sealed class InvalidWarehouseOrderException : Exception
{
    public InvalidWarehouseOrderException(string message)
        : base(message)
    {
    }
}
