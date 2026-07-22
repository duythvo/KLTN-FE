import { useFieldArray, useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

interface TableColumn {
  key: string;
  label: string;
  type: string;
}

interface RepeatingTableFieldProps {
  columns: TableColumn[];
  fieldName: string;
}

/**
 * Repeating-row table field for TABLE-type variables.
 *
 * Renders an editable table where each row represents one data entry
 * (e.g. a project member). Users can add/remove rows dynamically.
 * The columns are defined by the template variable's tableColumnsJson schema.
 *
 * Must be used inside a FormProvider context (react-hook-form).
 */
export function RepeatingTableField({
  columns,
  fieldName,
}: RepeatingTableFieldProps) {
  const { control, register } = useFormContext();
  const { fields, append, remove } = useFieldArray({
    control,
    name: fieldName,
  });

  const handleAddRow = () => {
    const emptyRow = Object.fromEntries(
      columns.map((c) => [c.key, ""])
    );
    append(emptyRow);
  };

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="w-10 px-2 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">
                STT
              </th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-3 py-2.5 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider"
                >
                  {col.label}
                </th>
              ))}
              <th className="w-12 px-2 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {fields.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + 2}
                  className="px-4 py-8 text-center text-gray-400 text-sm"
                >
                  Chưa có dữ liệu. Bấm &ldquo;Thêm dòng&rdquo; để bắt đầu.
                </td>
              </tr>
            ) : (
              fields.map((row, rowIdx) => (
                <tr
                  key={row.id}
                  className="hover:bg-gray-50/50 transition-colors"
                >
                  <td className="px-2 py-1.5 text-center text-xs font-medium text-gray-400">
                    {rowIdx + 1}
                  </td>
                  {columns.map((col) => (
                    <td key={col.key} className="px-1 py-1.5">
                      <Input
                        className="border-0 bg-transparent hover:bg-gray-50 focus-visible:bg-white focus-visible:ring-1 h-8 text-sm"
                        {...register(`${fieldName}.${rowIdx}.${col.key}`)}
                        type={
                          col.type === "NUMBER"
                            ? "number"
                            : col.type === "DATE"
                              ? "date"
                              : "text"
                        }
                        placeholder={col.label}
                      />
                    </td>
                  ))}
                  <td className="px-1 py-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-gray-400 hover:text-red-500"
                      onClick={() => remove(rowIdx)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleAddRow}
        className="text-[#21409A] border-[#21409A]/30 hover:bg-[#21409A]/5"
      >
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        Thêm dòng
      </Button>
    </div>
  );
}
