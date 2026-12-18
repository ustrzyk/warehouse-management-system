
using Warehouse.Domain.Enums;

namespace Warehouse.Domain.Entities;

// Dokument przyjęcia towaru do magazynu, od szkicu do zatwierdzonego przyjęcia.
public class GoodsReceipt
{
    public int Id { get; set; }

    public string Number { get; set; } = string.Empty;

    public int WarehouseId { get; set; }
    public Warehouse Warehouse { get; set; } = null!;

    public string? SupplierName { get; set; }

    public GoodsReceiptStatus Status { get; set; }
        = GoodsReceiptStatus.Draft;

    public DateTime CreatedAtUtc { get; set; }
        = DateTime.UtcNow;

    public DateTime? ReceivedAtUtc { get; set; }

    public int? LogisticUnitId { get; set; }
    public LogisticUnit? LogisticUnit { get; set; }

    // Zwiększany przy każdej zmianie dokumentu.
    public int Revision { get; set; }

    // SQL Server automatycznie aktualizuje tę wartość.
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();


    public ICollection<GoodsReceiptItem> Items { get; set; }
        = new List<GoodsReceiptItem>();
}
