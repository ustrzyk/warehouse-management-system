using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam przy próbie zamknięcia zamówienia, które nie jest w pełni skompletowane.
public sealed class WarehouseOrderNotFullyPickedException : Exception
{
    public WarehouseOrderNotFullyPickedException(string message)
        : base(message)
    {
    }
}
