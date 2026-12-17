using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

public sealed class DuplicateWarehouseOrderException : Exception
{
    public DuplicateWarehouseOrderException(
        Exception? innerException = null)
        : base(
            "Zamówienie o podanym numerze lub taka pozycja już istnieje.",
            innerException)
    {
    }
}
