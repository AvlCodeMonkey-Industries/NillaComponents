/**
 * Stands in for a server so the docs work as static files. Requests to `demo-api/*`, and PJax requests for this page,
 * are answered in the browser. Demo-only code, not part of the package.
 */

const people = Array.from({ length: 57 }, (_, i) => {
    const first = ['Ada', 'Grace', 'Alan', 'Linus', 'Margaret', 'Dennis', 'Barbara', 'Ken', 'Radia', 'Tim'][i % 10];
    const last = ['Lovelace', 'Hopper', 'Turing', 'Torvalds', 'Hamilton', 'Ritchie', 'Liskov', 'Thompson', 'Perlman', 'Berners-Lee'][(i * 7) % 10];
    return {
        id: i + 1,
        name: `${first} ${last}`,
        team: ['Platform', 'Web', 'Data', 'Security'][i % 4],
        joined: new Date(Date.UTC(2015 + (i % 10), (i * 5) % 12, (i % 27) + 1)).toISOString(),
        active: i % 3 !== 0,
    };
});

const fruits = ('Apple Apricot Avocado Banana Blackberry Blueberry Cherry Coconut Cranberry Date Fig Grape Grapefruit '
  + 'Guava Kiwi Lemon Lime Mango Melon Nectarine Orange Papaya Peach Pear Pineapple Plum Pomegranate '
  + 'Raspberry Strawberry Watermelon').split(' ');

const pjaxPages = {
    1: '<h4>Page one</h4><p>This content was loaded with <code>fetch</code> and swapped in without a full page load. The URL and the title changed too.</p>',
    2: '<h4>Page two</h4><p>Use the browser back button: PJax restores the previous page from history.</p>',
    3: '<h4>Page three</h4><p>Fields marked <code>autofocus</code> in new content get focus.</p><input type="text" placeholder="Focused after load" autofocus>',
};

const realFetch = window.fetch.bind(window);

/**
 * Waits a moment, so loading states can be seen.
 * @param {number} ms Milliseconds to wait.
 * @returns {Promise<void>}
 */
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Builds a JSON response.
 * @param {unknown} data Data to send.
 * @returns {Response} Response.
 */
const json = data => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });

window.fetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : `${input}`, window.location.href);
    const headers = new Headers(init.headers);

    if (url.pathname.endsWith('/demo-api/people')) {
        await delay(400);
        return json(people);
    }

    if (url.pathname.endsWith('/demo-api/fruits')) {
        await delay(150);
        const query = (url.searchParams.get('query') ?? '').toLowerCase();
        return json(fruits.filter(x => x.toLowerCase().includes(query)).map(x => ({ label: x, value: x.toLowerCase() })));
    }

    if (url.pathname.endsWith('/demo-api/broken')) {
        await delay(300);
        return new Response('Server error', { status: 500, statusText: 'Server error' });
    }

    if (headers.has('x-pjax') && url.pathname === window.location.pathname) {
        await delay(500);
        const search = url.searchParams.get('q');
        if (search !== null) {
            const matches = fruits.filter(x => x.toLowerCase().includes(search.toLowerCase()));
            const items = matches.map(x => `<li>${x}</li>`).join('') || '<li>No matches</li>';
            return new Response(`<h4>Results for “${search.replace(/[<>&"]/g, '')}”</h4><ul>${items}</ul>`, {
                status: 200,
                headers: { 'Content-Type': 'text/html', 'x-pjax-title': 'Search results · Nilla Components' },
            });
        }

        const page = url.searchParams.get('pjax-demo') ?? '1';
        if (!(page in pjaxPages)) {
            return new Response('Not found', { status: 404, statusText: 'Not found' });
        }
        return new Response(pjaxPages[page], {
            status: 200,
            headers: { 'Content-Type': 'text/html', 'x-pjax-title': `PJax page ${page} · Nilla Components` },
        });
    }

    return realFetch(input, init);
};
