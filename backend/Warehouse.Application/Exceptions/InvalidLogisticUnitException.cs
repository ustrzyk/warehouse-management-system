using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam niedozwoloną operację na palecie, np. zły status lub lokalizację.
public sealed class InvalidLogisticUnitException : Exception
{
    public InvalidLogisticUnitException(string message)
        : base(message)
    {
    }
}
