
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Warehouse.Domain.Entities;

namespace Warehouse.Infrastructure.Persistence.Configurations;

// Konfiguruję mapowanie pozycji palety w bazie danych.
public class LogisticUnitItemConfiguration
    : IEntityTypeConfiguration<LogisticUnitItem>
{
    // Konfiguruję mapowanie encji w bazie danych.
    public void Configure(
        EntityTypeBuilder<LogisticUnitItem> builder)
    {
        builder.ToTable("LogisticUnitItems", table =>
        {

            table.HasCheckConstraint(
                "CK_LogisticUnitItems_Quantity_NonNegative",
                "[Quantity] >= 0");

        });

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Quantity)
            .HasPrecision(18, 3)
            .IsRequired();

        builder.HasIndex(x => new
        {
            x.LogisticUnitId,
            x.ProductId,
            x.ProductBatchId
        })
            .IsUnique()
            .HasFilter(null);

        builder.HasOne(x => x.LogisticUnit)
            .WithMany(x => x.Items)
            .HasForeignKey(x => x.LogisticUnitId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Product)
            .WithMany()
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.ProductBatch)
            .WithMany()
            .HasForeignKey(x => new
            {
                x.ProductBatchId,
                x.ProductId
            })
            .HasPrincipalKey(x => new
            {
                x.Id,
                x.ProductId
            })
            .OnDelete(DeleteBehavior.Restrict);

        builder.Property(x => x.RowVersion)
            .IsRowVersion();

    }
}
