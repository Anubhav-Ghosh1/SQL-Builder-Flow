import { Schema, model, models } from "mongoose";

const QuerySchema = new Schema(
  {
    userId: { type: String, index: true },
    schemaId: { type: Schema.Types.ObjectId, ref: "DbSchema" },
    name: { type: String, required: true },
    ast: { type: Schema.Types.Mixed },
    sql: String,
    optimizedSql: String,
    explainPlan: Schema.Types.Mixed,
    suggestions: [String],
  },
  { timestamps: true }
);

export const QueryModel = models.Query || model("Query", QuerySchema);
