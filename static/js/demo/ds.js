/* SmartHR – hand-written data structures for the browser build (GitHub Pages).
 *
 * These mirror smarthr/ds/*.py line for line in behaviour: the employees live in
 * a singly linked list, attendance / payroll rows in a dynamic array, pending
 * attendance in a FIFO queue and the activity history in a LIFO stack.
 */
(function () {
  "use strict";

  /* --------------------------------------------------------- linked list */
  class LinkedListNode {
    constructor(data) {
      this.data = data;
      this.next = null;
    }
  }

  class SinglyLinkedList {
    constructor() {
      this.head = null;
      this._size = 0;
    }

    get length() {
      return this._size;
    }

    toArray() {
      const out = [];
      let current = this.head;
      while (current !== null) {
        out.push(current.data);
        current = current.next;
      }
      return out;
    }

    append(data) {
      const node = new LinkedListNode(data);
      if (this.head === null) {
        this.head = node;
      } else {
        let current = this.head;
        while (current.next !== null) current = current.next;
        current.next = node;
      }
      this._size += 1;
      return this._size - 1;
    }

    insertAt(index, data) {
      if (index < 0) index = 0;
      if (index >= this._size) return this.append(data);
      const node = new LinkedListNode(data);
      if (index === 0) {
        node.next = this.head;
        this.head = node;
        this._size += 1;
        return 0;
      }
      let previous = this.head;
      for (let i = 0; i < index - 1; i += 1) previous = previous.next;
      node.next = previous.next;
      previous.next = node;
      this._size += 1;
      return index;
    }

    deleteAt(index) {
      if (index < 0 || index >= this._size) throw new Error("deleteAt: index out of range");
      if (index === 0) {
        const removed = this.head;
        this.head = this.head.next;
        this._size -= 1;
        return removed.data;
      }
      let previous = this.head;
      for (let i = 0; i < index - 1; i += 1) previous = previous.next;
      const removed = previous.next;
      previous.next = removed.next;
      this._size -= 1;
      return removed.data;
    }

    replaceAt(index, data) {
      if (index < 0 || index >= this._size) throw new Error("replaceAt: index out of range");
      let current = this.head;
      for (let i = 0; i < index; i += 1) current = current.next;
      const previous = current.data;
      current.data = data;
      return previous;
    }

    /* Linear search over the chain: one comparison per node, in order. */
    find(predicate) {
      let current = this.head;
      let index = 0;
      let comparisons = 0;
      while (current !== null) {
        comparisons += 1;
        if (predicate(current.data)) {
          return { data: current.data, index, comparisons };
        }
        current = current.next;
        index += 1;
      }
      return { data: null, index: -1, comparisons };
    }
  }

  /* ------------------------------------------------------- dynamic array */
  class DynamicArray {
    constructor(capacity) {
      this._capacity = Math.max(1, capacity || 8);
      this._items = new Array(this._capacity).fill(null);
      this._size = 0;
      this.growths = 0;
    }

    get length() {
      return this._size;
    }

    get capacity() {
      return this._capacity;
    }

    _grow() {
      const next = new Array(this._capacity * 2).fill(null);
      for (let i = 0; i < this._size; i += 1) next[i] = this._items[i]; // manual copy
      this._items = next;
      this._capacity *= 2;
      this.growths += 1;
    }

    get(index) {
      if (index < 0 || index >= this._size) throw new Error("DynamicArray: index out of range");
      return this._items[index];
    }

    set(index, value) {
      if (index < 0 || index >= this._size) throw new Error("DynamicArray: index out of range");
      this._items[index] = value;
    }

    append(value) {
      if (this._size === this._capacity) this._grow();
      this._items[this._size] = value;
      this._size += 1;
      return this._size - 1;
    }

    insertAt(index, value) {
      if (index < 0) index = 0;
      if (index > this._size) index = this._size;
      if (this._size === this._capacity) this._grow();
      for (let i = this._size; i > index; i -= 1) this._items[i] = this._items[i - 1];
      this._items[index] = value;
      this._size += 1;
      return index;
    }

    removeAt(index) {
      if (index < 0 || index >= this._size) throw new Error("DynamicArray: remove index out of range");
      const removed = this._items[index];
      for (let i = index; i < this._size - 1; i += 1) this._items[i] = this._items[i + 1];
      this._items[this._size - 1] = null;
      this._size -= 1;
      return removed;
    }

    removeWhere(predicate) {
      for (let i = 0; i < this._size; i += 1) {
        if (predicate(this._items[i])) return this.removeAt(i);
      }
      return null;
    }

    findIndex(predicate) {
      for (let i = 0; i < this._size; i += 1) {
        if (predicate(this._items[i])) return i;
      }
      return -1;
    }

    filter(predicate) {
      const out = [];
      for (let i = 0; i < this._size; i += 1) {
        if (predicate(this._items[i])) out.push(this._items[i]);
      }
      return out;
    }

    toArray() {
      const out = [];
      for (let i = 0; i < this._size; i += 1) out.push(this._items[i]);
      return out;
    }

    clear() {
      this._items = new Array(this._capacity).fill(null);
      this._size = 0;
    }
  }

  /* ---------------------------------------------------------------- stack */
  class Stack {
    constructor(limit) {
      this.items = [];
      this.limit = limit || 300;
    }

    get depth() {
      return this.items.length;
    }

    isEmpty() {
      return this.items.length === 0;
    }

    push(item) {
      this.items.push(item);
      if (this.items.length > this.limit) {
        this.items.splice(0, this.items.length - this.limit); // drop oldest entries
      }
    }

    pop() {
      if (!this.items.length) throw new Error("pop: stack is empty");
      return this.items.pop();
    }

    peek() {
      return this.items.length ? this.items[this.items.length - 1] : null;
    }

    newestFirst(limit) {
      const data = this.items.slice().reverse();
      return limit === undefined || limit === null ? data : data.slice(0, limit);
    }

    toArray() {
      return this.items.slice();
    }
  }

  /* ---------------------------------------------------------------- queue */
  class QueueNode {
    constructor(data) {
      this.data = data;
      this.next = null;
    }
  }

  class Queue {
    constructor() {
      this.front = null;
      this.rear = null;
      this._size = 0;
      this.processed = 0;
    }

    get length() {
      return this._size;
    }

    isEmpty() {
      return this.front === null;
    }

    enqueue(item) {
      const node = new QueueNode(item);
      if (this.rear === null) {
        this.front = node;
        this.rear = node;
      } else {
        this.rear.next = node;
        this.rear = node;
      }
      this._size += 1;
      return this._size;
    }

    dequeue() {
      if (this.front === null) throw new Error("dequeue: queue is empty");
      const node = this.front;
      this.front = node.next;
      if (this.front === null) this.rear = null;
      this._size -= 1;
      this.processed += 1;
      return node.data;
    }

    peek() {
      return this.front === null ? null : this.front.data;
    }

    toArray() {
      const out = [];
      let current = this.front;
      while (current !== null) {
        out.push(current.data);
        current = current.next;
      }
      return out;
    }

    clear() {
      this.front = null;
      this.rear = null;
      this._size = 0;
    }
  }

  /* ---------------------------------------------------- search and sort */
  function bubbleSort(items, key, descending) {
    const arr = items.slice();
    const n = arr.length;
    let comparisons = 0;
    let swaps = 0;
    let passes = 0;

    for (let i = 0; i < n - 1; i += 1) {
      let swapped = false;
      passes += 1;
      for (let j = 0; j < n - 1 - i; j += 1) {
        comparisons += 1;
        const left = key(arr[j]);
        const right = key(arr[j + 1]);
        const outOfOrder = descending ? left < right : left > right;
        if (outOfOrder) {
          const swap = arr[j];
          arr[j] = arr[j + 1];
          arr[j + 1] = swap;
          swaps += 1;
          swapped = true;
        }
      }
      if (!swapped) break;
    }
    return { items: arr, comparisons, swaps, passes };
  }

  function insertionSort(items, key, descending) {
    const arr = items.slice();
    let comparisons = 0;
    let shifts = 0;

    for (let i = 1; i < arr.length; i += 1) {
      const current = arr[i];
      const currentKey = key(current);
      let j = i - 1;
      while (j >= 0) {
        comparisons += 1;
        const move = descending ? key(arr[j]) < currentKey : key(arr[j]) > currentKey;
        if (!move) break;
        arr[j + 1] = arr[j];
        shifts += 1;
        j -= 1;
      }
      arr[j + 1] = current;
    }
    return { items: arr, comparisons, shifts, passes: Math.max(0, arr.length - 1) };
  }

  function selectionSort(items, key, descending) {
    const arr = items.slice();
    const n = arr.length;
    let comparisons = 0;
    let swaps = 0;
    for (let i = 0; i < n - 1; i += 1) {
      let target = i;
      for (let j = i + 1; j < n; j += 1) {
        comparisons += 1;
        const better = descending ? key(arr[j]) > key(arr[target]) : key(arr[j]) < key(arr[target]);
        if (better) target = j;
      }
      if (target !== i) {
        const swap = arr[i];
        arr[i] = arr[target];
        arr[target] = swap;
        swaps += 1;
      }
    }
    return { items: arr, comparisons, swaps, passes: Math.max(0, n - 1) };
  }

  function linearSearch(items, target, key) {
    const accessor = key || ((x) => x);
    let comparisons = 0;
    for (let index = 0; index < items.length; index += 1) {
      comparisons += 1;
      if (accessor(items[index]) === target) {
        return { found: true, index, item: items[index], comparisons };
      }
    }
    return { found: false, index: -1, item: null, comparisons };
  }

  function binarySearch(sortedItems, target, key) {
    const accessor = key || ((x) => x);
    let low = 0;
    let high = sortedItems.length - 1;
    let comparisons = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      comparisons += 1;
      const value = accessor(sortedItems[mid]);
      if (value === target) return { found: true, index: mid, item: sortedItems[mid], comparisons };
      if (value < target) low = mid + 1;
      else high = mid - 1;
    }
    return { found: false, index: -1, item: null, comparisons };
  }

  window.SmartHRDS = {
    SinglyLinkedList,
    DynamicArray,
    Stack,
    Queue,
    bubbleSort,
    insertionSort,
    selectionSort,
    linearSearch,
    binarySearch,
  };
})();
