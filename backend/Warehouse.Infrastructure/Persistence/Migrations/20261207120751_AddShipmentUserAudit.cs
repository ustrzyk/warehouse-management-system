using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Warehouse.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddShipmentUserAudit : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CreatedByUserId",
                table: "Shipments",
                type: "nvarchar(450)",
                maxLength: 450,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ShippedByUserId",
                table: "Shipments",
                type: "nvarchar(450)",
                maxLength: 450,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Shipments_CreatedByUserId",
                table: "Shipments",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Shipments_ShippedByUserId",
                table: "Shipments",
                column: "ShippedByUserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Shipments_CreatedByUserId",
                table: "Shipments");

            migrationBuilder.DropIndex(
                name: "IX_Shipments_ShippedByUserId",
                table: "Shipments");

            migrationBuilder.DropColumn(
                name: "CreatedByUserId",
                table: "Shipments");

            migrationBuilder.DropColumn(
                name: "ShippedByUserId",
                table: "Shipments");
        }
    }
}
