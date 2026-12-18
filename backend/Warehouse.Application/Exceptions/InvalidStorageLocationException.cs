using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam niedozwoloną operację na lokalizacji.
public sealed class InvalidStorageLocationException : Exception
{
    public InvalidStorageLocationException(string message)
        : base(message)
    {
    }
}
