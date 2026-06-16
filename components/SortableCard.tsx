"use client";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2 } from "lucide-react";

interface Props {
  id: string;
  onRemove: () => void;
  children: React.ReactNode;
}

export default function SortableCard({ id, onRemove, children }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group relative space-y-2 rounded-lg border border-border bg-panel/60 p-3"
    >
      {/* drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="absolute left-1.5 top-3 cursor-grab touch-none rounded p-0.5 text-gray-600 opacity-0 transition group-hover:opacity-100 active:cursor-grabbing"
        tabIndex={-1}
        title="Drag to reorder"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>

      {/* remove */}
      <button
        onClick={onRemove}
        className="absolute right-2 top-2 rounded p-0.5 text-gray-600 opacity-0 transition group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      <div className="pl-4">{children}</div>
    </div>
  );
}
