import Sortable from 'sortablejs';
import List from './List.js';

// Registers SortableJS with nilla-list so lists with drag handles can be reordered.
// Import this entry instead of `./List.js` when you want reordering. Requires the `sortablejs` package.
List.useSortable(Sortable);

export default List;
