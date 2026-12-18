using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam, gdy operacja na magazynie łamie regułę biznesową.
public sealed class InvalidWarehouseException : Exception
{
    public InvalidWarehouseException(string message)
        : base(message)
    {
    }
}
