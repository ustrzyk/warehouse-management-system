using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam przy zdublowanym numerze zamówienia albo powtórzonej pozycji.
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
