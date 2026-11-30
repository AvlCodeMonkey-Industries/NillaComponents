import BaseComponent from './BaseComponent.js';
import defineElement from '../utils/defineElement.js';

/**
 * Connects a number input with a range input for usability.
 */
class SliderInput extends BaseComponent {
    constructor() {
        super('slider');

        const rangeInput = this.getElement('range');
        const textInput = this.getElement('text');
        if (rangeInput && textInput) {
            rangeInput.addEventListener('input', () => {
                textInput.value = rangeInput.value;
            });
            textInput.addEventListener('input', () => {
                rangeInput.value = textInput.value;
            });
        }
    }
}

defineElement('nilla-slider-input', SliderInput);

export default SliderInput;
