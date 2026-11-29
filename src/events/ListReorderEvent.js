/**
 * Event dispatched by nilla-list after the user drags an item to a new position. It bubbles, so a form can listen for it.
 */
class ListReorderEvent extends Event {
    /**
     * Name of the event.
     * @type {string}
     */
    static Name = 'nilla:list-reorder';

    /**
     * Create the event.
     */
    constructor() {
        super(ListReorderEvent.Name, { bubbles: true });
    }
}

export default ListReorderEvent;
