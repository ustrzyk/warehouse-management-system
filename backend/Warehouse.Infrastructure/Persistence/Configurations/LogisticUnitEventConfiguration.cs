using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Warehouse.Domain.Entities;

namespace Warehouse.Infrastructure.Persistence.Configurations;

// Konfiguruję mapowanie zdarzeń palety w bazie danych.
public sealed class LogisticUnitEventConfiguration
    : IEntityTypeConfiguration<LogisticUnitEvent>
{
    // Konfiguruję mapowanie encji w bazie danych.
    public void Configure(
        EntityTypeBuilder<LogisticUnitEvent> builder)
    {
        builder.ToTable("LogisticUnitEvents");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.LogisticUnitCode)
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.EventType)
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(x => x.OccurredAtUtc)
            .HasColumnType("datetime2(3)")
            .IsRequired();

        builder.Property(x => x.PerformedByUserId)
            .HasMaxLength(450)
            .IsRequired();

        builder.Property(x => x.FromLocationCode)
            .HasMaxLength(50);

        builder.Property(x => x.ToLocationCode)
            .HasMaxLength(50);

        builder.Property(x => x.GoodsReceiptNumber)
            .HasMaxLength(100);

        builder.Property(x => x.Note)
            .HasMaxLength(250);

        builder.HasOne(x => x.LogisticUnit)
            .WithMany(x => x.Events)
            .HasForeignKey(x => x.LogisticUnitId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new
        {
            x.LogisticUnitId,
            x.OccurredAtUtc
        });

        builder.HasIndex(x => new
        {
            x.EventType,
            x.OccurredAtUtc
        });

        builder.HasIndex(x => new
        {
            x.PerformedByUserId,
            x.OccurredAtUtc
        });
    }
}