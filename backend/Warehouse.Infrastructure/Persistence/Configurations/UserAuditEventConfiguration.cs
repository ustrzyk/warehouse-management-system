using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Warehouse.Domain.Entities;

namespace Warehouse.Infrastructure.Persistence.Configurations;

// Konfiguruję mapowanie zdarzenia audytu użytkownika w bazie danych.
public sealed class UserAuditEventConfiguration
    : IEntityTypeConfiguration<UserAuditEvent>
{
    // Konfiguruję mapowanie encji w bazie danych.
    public void Configure(
        EntityTypeBuilder<UserAuditEvent> builder)
    {
        builder.ToTable("UserAuditEvents");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.EventType)
            .HasConversion<string>()
            .HasMaxLength(40)
            .IsRequired();

        builder.Property(x => x.OccurredAtUtc)
            .HasColumnType("datetime2(3)")
            .IsRequired();

        builder.Property(x => x.PerformedByUserId)
            .HasMaxLength(450)
            .IsRequired();

        builder.Property(x => x.PerformedByEmail)
            .HasMaxLength(256);

        builder.Property(x => x.TargetUserId)
            .HasMaxLength(450)
            .IsRequired();

        builder.Property(x => x.TargetUserEmail)
            .HasMaxLength(256)
            .IsRequired();

        builder.Property(x => x.TargetUserFullName)
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(x => x.PreviousValue)
            .HasMaxLength(250);

        builder.Property(x => x.NewValue)
            .HasMaxLength(250);

        builder.Property(x => x.Note)
            .HasMaxLength(500);

        builder.HasIndex(x => new
        {
            x.TargetUserId,
            x.OccurredAtUtc
        });

        builder.HasIndex(x => new
        {
            x.PerformedByUserId,
            x.OccurredAtUtc
        });

        builder.HasIndex(x => new
        {
            x.EventType,
            x.OccurredAtUtc
        });

        builder.HasIndex(x => x.OccurredAtUtc);
    }
}
