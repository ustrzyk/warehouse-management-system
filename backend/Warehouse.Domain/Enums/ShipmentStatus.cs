using System;
using System.Collections.Generic;
using System.Text;


namespace Warehouse.Domain.Enums;

// Statusy wysyłki: przygotowana albo już wysłana.
public enum ShipmentStatus
{
    Prepared = 0,
    Shipped = 1
}
