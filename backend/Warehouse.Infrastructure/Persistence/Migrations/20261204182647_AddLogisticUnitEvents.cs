using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Warehouse.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddLogisticUnitEvents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LogisticUnitEvents",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    LogisticUnitId = table.Column<int>(type: "int", nullable: false),
                    LogisticUnitCode = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    EventType = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    OccurredAtUtc = table.Column<DateTime>(type: "datetime2(3)", nullable: false),
                    PerformedByUserId = table.Column<string>(type: "nvarchar(450)", maxLength: 450, nullable: false),
                    FromStorageLocationId = table.Column<int>(type: "int", nullable: true),
                    FromLocationCode = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    ToStorageLocationId = table.Column<int>(type: "int", nullable: true),
                    ToLocationCode = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    GoodsReceiptId = table.Column<int>(type: "int", nullable: true),
                    GoodsReceiptNumber = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    Note = table.Column<string>(type: "nvarchar(250)", maxLength: 250, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LogisticUnitEvents", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LogisticUnitEvents_LogisticUnits_LogisticUnitId",
                        column: x => x.LogisticUnitId,
                        principalTable: "LogisticUnits",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LogisticUnitEvents_EventType_OccurredAtUtc",
                table: "LogisticUnitEvents",
                columns: new[] { "EventType", "OccurredAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_LogisticUnitEvents_LogisticUnitId_OccurredAtUtc",
                table: "LogisticUnitEvents",
                columns: new[] { "LogisticUnitId", "OccurredAtUtc" });

            migrationBuilder.CreateIndex(
                name: "IX_LogisticUnitEvents_PerformedByUserId_OccurredAtUtc",
                table: "LogisticUnitEvents",
                columns: new[] { "PerformedByUserId", "OccurredAtUtc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LogisticUnitEvents");
        }
    }
}
