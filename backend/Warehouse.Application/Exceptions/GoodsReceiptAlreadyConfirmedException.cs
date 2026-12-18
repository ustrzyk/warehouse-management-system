using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Application.Exceptions;

// Rzucam przy próbie zmiany przyjęcia, które jest już zatwierdzone.
public sealed class GoodsReceiptAlreadyConfirmedException : Exception
{
    public GoodsReceiptAlreadyConfirmedException()
        : base("Dokument przyjecia zostal juz zatwierdzony.")
    {
    }
}
