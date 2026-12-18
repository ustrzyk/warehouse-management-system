using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Zgłaszam, że w magazynie brakuje towaru na pokrycie zamówienia.
public sealed class InsufficientWarehouseStockException
    : Exception
{
    public InsufficientWarehouseStockException(string message)
        : base(message)
    {
    }
}
