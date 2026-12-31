import type { DataGridProps, GridValidRowModel } from '@mui/x-data-grid';
import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import '../../css/data-table.css';

// Keep the grid out of the initial download for dashboards and learning maps.
const DataGrid = lazy(async () => {
    const { DataGrid } = await import('@mui/x-data-grid/DataGrid');
    return { default: DataGrid };
}) as typeof import('@mui/x-data-grid').DataGrid;

type TableProps<Row extends GridValidRowModel> = DataGridProps<Row> & {
    empty: ReactNode;
};

const pageSizes = [10, 20, 50];
const initialState = {
    pagination: { paginationModel: { page: 0, pageSize: 10 } },
};
const rowHeight = () => 'auto' as const;

export function DataTable<Row extends GridValidRowModel>({
    empty,
    rows,
    ...props
}: TableProps<Row>) {
    if (!rows || (!rows.length && !props.rowCount)) return empty;

    return (
        <div className="school-table">
            <Suspense
                fallback={
                    <div className="row" role="status">
                        Loading table…
                    </div>
                }
            >
                <DataGrid<Row>
                    rows={rows}
                    columnHeaderHeight={40}
                    getRowHeight={rowHeight}
                    rowSelection={false}
                    disableColumnMenu
                    disableColumnFilter
                    sortingOrder={['asc', 'desc']}
                    initialState={initialState}
                    pageSizeOptions={pageSizes}
                    hideFooter={rows.length <= pageSizes[0]}
                    {...props}
                />
            </Suspense>
        </div>
    );
}
