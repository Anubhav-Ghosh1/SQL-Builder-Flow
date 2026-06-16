import { Schema, model, models } from "mongoose";

const ColumnSchema = new Schema(
  {
    name: { type: String, required: true },
    type: { type: String, required: true },
    nullable: { type: Boolean, default: true },
    isPrimary: { type: Boolean, default: false },
    isUnique: { type: Boolean, default: false },
    defaultVal: String,
    references: {
      table: String,
      column: String,
    },
  },
  { _id: false }
);

const TableSchema = new Schema(
  {
    name: { type: String, required: true },
    columns: [ColumnSchema],
    indexes: [{ name: String, columns: [String], unique: Boolean }],
  },
  { _id: false }
);

const DbSchema = new Schema(
  {
    userId: { type: String, index: true },
    name: { type: String, required: true },
    dialect: { type: String, default: "postgres" },
    tables: [TableSchema],
    rawDdl: String,
  },
  { timestamps: true }
);

export type IColumn = {
  name: string;
  type: string;
  nullable?: boolean;
  isPrimary?: boolean;
  isUnique?: boolean;
  defaultVal?: string;
  references?: { table: string; column: string };
};

export type ITable = {
  name: string;
  columns: IColumn[];
  indexes?: { name: string; columns: string[]; unique?: boolean }[];
};

export const DbSchemaModel = models.DbSchema || model("DbSchema", DbSchema);
