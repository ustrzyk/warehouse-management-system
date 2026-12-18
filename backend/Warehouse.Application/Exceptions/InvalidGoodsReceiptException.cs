using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam, gdy dane przyjęcia łamią regułę biznesową.
public sealed class InvalidGoodsReceiptException : Exception
{
    public InvalidGoodsReceiptException(string message)
        : base(message)
    {
    }
}
