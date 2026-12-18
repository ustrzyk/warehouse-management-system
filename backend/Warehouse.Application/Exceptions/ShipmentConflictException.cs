using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam przy konflikcie wysyłki, np. gdy zamówienie ma już wysyłkę.
public sealed class ShipmentConflictException : Exception
{
    public ShipmentConflictException(
        string message,
        Exception? innerException = null)
        : base(message, innerException)
    {
    }
}
