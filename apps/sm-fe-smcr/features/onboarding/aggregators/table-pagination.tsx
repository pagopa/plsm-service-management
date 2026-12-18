"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PAGE_SIZES = [10, 25, 50] as const;

type PaginationProps = {
  page: number;
  totalPages: number;
  pageSize: number;
  start: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

/** Paginazione lato FE di una lista già caricata per intero. */
export function usePagination<T>(items: readonly T[]) {
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);
  const [page, setPage] = useState(1);

  // safePage tiene la pagina valida anche se la lista si accorcia (dopo un
  // salvataggio o una ricerca).
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  const pagination: PaginationProps = {
    page: safePage,
    totalPages,
    pageSize,
    start,
    total: items.length,
    onPageChange: setPage,
    onPageSizeChange: (size) => {
      setPageSize(size);
      setPage(1);
    },
  };

  return {
    pageRows: items.slice(start, start + pageSize),
    pagination,
    resetPage: () => setPage(1),
  };
}

export function TablePagination({
  page,
  totalPages,
  pageSize,
  start,
  total,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const rangeLabel =
    total === 0
      ? "0 di 0"
      : `${start + 1} - ${Math.min(start + pageSize, total)} di ${total}`;

  return (
    <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Select
          value={String(pageSize)}
          onValueChange={(value) => onPageSizeChange(Number(value))}
        >
          <SelectTrigger className="h-8 w-[72px]" aria-label="Righe per pagina">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span>per pagina</span>
      </div>
      <p className="text-muted-foreground text-center text-sm">{rangeLabel}</p>
      <div className="flex justify-center gap-1 sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-8"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Pagina precedente"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-8"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Pagina successiva"
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
