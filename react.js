const TEXT_ELEMENT = 'TEXT_ELEMENT';

function createElement(type, props, ...children) {
    return {
        type,
        props: {
            ...props,
            children: children.flat()
                .filter(child => child != null && child !== false)
                .map(child =>
                    (typeof child === 'string' || typeof child === 'number')
                        ? { type: TEXT_ELEMENT, props: { nodeValue: child, children: [] } }
                        : child
                ),
        },
    };
}

let states = [];
let stateIndex = 0;

function useState(initialValue) {
    const currentIndex = stateIndex;
    states[currentIndex] = states[currentIndex] ?? initialValue;
    const oldState = states[currentIndex];

    function setState(newValue) {
        const nextState = typeof newValue === 'function' ? newValue(oldState) : newValue;
        if (nextState === oldState) return;

        states[currentIndex] = nextState;
        rerender();
    }

    stateIndex++;
    return [oldState, setState];
}

function createDomElement(vnode) {
    if (vnode.type === TEXT_ELEMENT) {
        const el = document.createTextNode(vnode.props.nodeValue);
        vnode._dom = el;
        return el;
    }

    if (typeof vnode.type === 'function') {
        const childVNode = vnode.type(vnode.props);
        vnode._child = childVNode;
        const dom = createDomElement(childVNode);
        vnode._dom = dom;
        return dom;
    }

    const el = document.createElement(vnode.type);
    vnode._dom = el;
    updateProps(el, vnode.props);
    vnode.props.children.forEach(child => {
        el.appendChild(createDomElement(child));
    });
    return el;
}

function updateProps(el, newProps, oldProps = {}) {
    const allProps = { ...oldProps, ...newProps };

    Object.keys(allProps).forEach(prop => {
        if (prop === 'children' || prop === '_dom' || prop === '_child') return;

        const oldValue = oldProps[prop];
        const newValue = newProps[prop];

        if (oldValue === newValue) return;

        if (prop.startsWith('on')) {
            const eventType = prop.slice(2).toLowerCase();
            if (oldValue) el.removeEventListener(eventType, oldValue);
            if (newValue) el.addEventListener(eventType, newValue);
        } else if (prop === 'style' && typeof newValue === 'object') {
            if (typeof oldValue === 'object') {
                for (let k in oldValue) {
                    if (!(k in newValue)) el.style[k] = '';
                }
            }
            Object.assign(el.style, newValue);
        } else if (newValue == null || newValue === false) {
            el.removeAttribute(prop);
        } else {
            el[prop] = newValue;
        }
    });
}

function reconcile(parentDom, newNode, oldNode) {
    if (!oldNode) {
        parentDom.appendChild(createDomElement(newNode));
        return;
    }

    if (!newNode) {
        parentDom.removeChild(oldNode._dom);
        return;
    }

    if (newNode.type !== oldNode.type) {
        parentDom.replaceChild(createDomElement(newNode), oldNode._dom);
        return;
    }

    if (typeof newNode.type === 'function') {
        const oldChildVNode = oldNode._child;

        const newChildVNode = newNode.type(newNode.props);

        reconcile(parentDom, newChildVNode, oldChildVNode);

        newNode._child = newChildVNode;
        newNode._dom = newChildVNode._dom;
        return;
    }


    if (newNode.type === TEXT_ELEMENT) {
        if (newNode.props.nodeValue !== oldNode.props.nodeValue) {
            oldNode._dom.nodeValue = newNode.props.nodeValue;
        }
        newNode._dom = oldNode._dom;
        return;
    }

    newNode._dom = oldNode._dom;
    updateProps(newNode._dom, newNode.props, oldNode.props);

    const newChildren = newNode.props.children;
    const oldChildren = oldNode.props.children;
    const maxLen = Math.max(newChildren.length, oldChildren.length);

    for (let i = 0; i < maxLen; i++) {
        reconcile(newNode._dom, newChildren[i], oldChildren[i]);
    }
}


let _rootContainer = null;
let _rootComponent = null;
let _currentRootVNode = null;

function rerender() {
    stateIndex = 0;
    const newRootVNode = createElement(_rootComponent);
    reconcile(_rootContainer, newRootVNode, _currentRootVNode);
    _currentRootVNode = newRootVNode;
}

function renderApp(AppComponent, container) {
    _rootComponent = AppComponent;
    _rootContainer = container;
    _currentRootVNode = null;
    rerender();
}

function Counter() {
    const [count, setCount] = useState(0);
    return createElement(
        'button',
        {
            onclick: () => setCount(c => c + 1),
            style: { padding: '10px', fontSize: '16px', margin: '5px' }
        },
        `Count: ${count}` // createElement теперь обернет это в TEXT_ELEMENT
    );
}

function App() {
    const [count, setCount] = useState(0);
    return createElement(
        'div',
        { style: { border: '1px solid red', padding: '20px' } },
        createElement('h1', null, 'Тест счетчика'),
        createElement('p', null, 'Нажмите на кнопки:'),
        createElement(Counter),
        createElement(Counter),
        createElement('hr'),
        createElement(
            'button',
            { onclick: () => setCount(c => c + 1) },
            `Счетчик приложения: ${count}`
        )
    );
}

renderApp(App, document.getElementById('root'));