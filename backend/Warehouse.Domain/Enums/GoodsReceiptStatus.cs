using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Domain.Enums;

// Statusy przyjęcia: szkic do edycji albo przyjęte na magazyn.
public enum GoodsReceiptStatus
{
    Draft = 0,
    Received = 1
}
