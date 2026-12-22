import { Database, FileBraces, FileSpreadsheet, HardDrive, Leaf } from 'lucide-react';

import type { DataSourceKind } from '@/features/data-sources/types/data-source.types';
import { cn } from '@/lib/utils';

const ICONS: Record<DataSourceKind, typeof Database> = {
  postgres: Database,
  mysql: Database,
  mongodb: Leaf,
  sqlite_file: HardDrive,
  csv_file: FileSpreadsheet,
  json_file: FileBraces,
};

/** Decorative: the kind is always written next to it. */
export function KindIcon({ kind, className }: { kind: string; className?: string }) {
  const Icon = kind in ICONS ? ICONS[kind as DataSourceKind] : Database;
  return <Icon className={cn('h-4 w-4 shrink-0', className)} aria-hidden="true" />;
}
