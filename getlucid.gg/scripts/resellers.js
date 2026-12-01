(() => {
    const Page = document.querySelector( '[data-resellers]' );
    if ( !Page )
        return;

    window.setTimeout( () => {
        Page.dataset.entrance = 'done';
    }, 1600 );

    const Grid = Page.querySelector( '[data-listings]' );
    const State = Page.querySelector( '[data-list-state]' );
    const Status = Page.querySelector( '[data-list-status]' );
    const Retry = Page.querySelector( '[data-list-retry]' );
    let Loading = false;

    function Element( Tag, Class, Text = '' ) {
        const Node = document.createElement( Tag );
        Node.className = Class;
        Node.textContent = Text;
        return Node;
    }

    function Link( Value ) {
        if ( typeof Value !== 'string' || /[\u0000-\u0020\u007f]/.test( Value ) )
            return null;

        try {
            const Address = new URL( Value );
            return Address.protocol === 'https:' && Address.hostname && !Address.username && !Address.password ? Address : null;
        } catch {
            return null;
        }
    }

    function Photo( Value ) {
        if ( typeof Value !== 'string' )
            return '';

        return /^\/api\/site\/photos\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test( Value ) || /^\/assets\/images\/resellers\/[a-z0-9._-]+\.(?:avif|webp|png|jpe?g)$/i.test( Value ) ? Value : '';
    }

    function Card( Listing ) {
        const Address = Link( Listing.Link );
        if ( !Address || typeof Listing.Name !== 'string' || !Listing.Name.trim() || Listing.Published !== true )
            return null;

        const Item = Element( 'li', 'ResellerItem' );
        Item.dataset.reveal = '';
        const Anchor = Element( 'a', 'ResellerCard Card' );
        Anchor.href = Address.href;
        Anchor.target = '_blank';
        Anchor.rel = 'noopener noreferrer';
        const Shot = Element( 'span', 'ResellerShot' );
        const Frame = Element( 'span', 'ShotFrame' );
        const Initials = Listing.Name.trim().split( /\s+/ ).slice( 0, 2 ).map( ( Word ) => Array.from( Word )[ 0 ] ).join( '' ).toUpperCase();
        const Fallback = Element( 'span', 'ResellerInitials', Initials );
        Fallback.setAttribute( 'aria-hidden', 'true' );
        Frame.append( Fallback );
        const Source = Photo( Listing.Photo );

        if ( Source ) {
            const Image = Element( 'img', 'ShotLogo' );
            Image.alt = '';
            Image.width = 128;
            Image.height = 128;
            Image.loading = 'lazy';
            Image.decoding = 'async';
            Image.addEventListener( 'load', () => Fallback.hidden = true, { once: true } );
            Image.addEventListener( 'error', () => Image.remove(), { once: true } );
            Image.src = Source;
            Frame.append( Image );
        }

        Shot.append( Frame );
        Anchor.append( Shot, Element( 'span', 'ResellerName', Listing.Name ) );
        Anchor.append( Element( 'span', 'ResellerDescription', typeof Listing.Description === 'string' ? Listing.Description : '' ) );

        const Domain = Element( 'span', 'ResellerDomain', Address.hostname.replace( /^www\./i, '' ) );
        const Icon = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
        Icon.setAttribute( 'class', 'VisitIcon' );
        Icon.setAttribute( 'viewBox', '0 0 16 16' );
        Icon.setAttribute( 'aria-hidden', 'true' );
        const Path = document.createElementNS( 'http://www.w3.org/2000/svg', 'path' );
        Path.setAttribute( 'd', 'M4 12 12 4M4 4h8v8' );
        Icon.append( Path );
        Domain.append( Icon );
        Anchor.append( Domain, Element( 'span', 'VisuallyHidden', ' (opens in a new tab)' ) );
        Item.append( Anchor );
        return Item;
    }

    function ShowState( Kind, Title, Message ) {
        State.dataset.listState = Kind;
        State.hidden = false;
        State.querySelector( '[data-list-title]' ).textContent = Title;
        State.querySelector( '[data-list-message]' ).textContent = Message;
        Retry.hidden = Kind !== 'error';
        Retry.disabled = Loading;
        Grid.hidden = true;
        Grid.setAttribute( 'aria-busy', String( Loading ) );
        Status.textContent = `${ Title }. ${ Message }`;
    }

    async function Load() {
        if ( Loading || !Grid || !State )
            return;

        Loading = true;
        ShowState( 'loading', 'Finding resellers', 'Loading the latest places to get Lucid.' );
        const Controller = new AbortController();
        const Timeout = window.setTimeout( () => Controller.abort(), 10000 );

        try {
            const Response = await fetch( '/api/site/resellers', {
                headers: { 'Api-Version': '1', Accept: 'application/json' },
                credentials: 'omit',
                mode: 'same-origin',
                referrerPolicy: 'same-origin',
                cache: 'no-store',
                redirect: 'error',
                signal: Controller.signal
            } );
            if ( !Response.ok )
                throw new Error( 'Resellers unavailable' );

            const Result = await Response.json();
            if ( !Array.isArray( Result.Data ) )
                throw new Error( 'Unexpected reseller list' );

            const Cards = Result.Data.map( ( Listing ) => Listing && typeof Listing === 'object' ? Card( Listing ) : null ).filter( Boolean );
            if ( Result.Data.length && !Cards.length )
                throw new Error( 'No valid reseller listings' );

            Grid.replaceChildren( ...Cards );
            if ( !Cards.length ) {
                ShowState( 'empty', 'Check back soon', 'No resellers are listed right now.' );
                return;
            }

            State.hidden = true;
            Grid.hidden = false;
            Grid.setAttribute( 'aria-busy', 'false' );
            Status.textContent = `${ Cards.length } ${ Cards.length === 1 ? 'reseller' : 'resellers' } available.`;
            if ( window.Lucid?.reveal )
                window.Lucid.reveal( Page );
            else
                Cards.forEach( ( Item ) => Item.dataset.revealed = '' );
        } catch {
            ShowState( 'error', 'Couldn’t load resellers', 'Please try again in a moment.' );
        } finally {
            window.clearTimeout( Timeout );
            Loading = false;
            Retry.disabled = false;
            Grid.setAttribute( 'aria-busy', 'false' );
        }
    }

    Retry?.addEventListener( 'click', Load );
    Load();

    const Picker = Page.querySelector( '[data-plan-picker]' );
    if ( !Picker )
        return;

    const Plans = {
        weekly: { Name: 'Weekly', Price: 5.99, Days: 7 },
        monthly: { Name: 'Monthly', Price: 19.99, Days: 30 },
        quarterly: { Name: 'Quarterly', Price: 39.99, Days: 90, Saving: 'save 33%' }
    };
    const Inputs = [ ...Picker.querySelectorAll( 'input[name="plan"]' ) ];
    const Summary = Picker.querySelector( '[data-plan-summary]' );
    const PlanStatus = Picker.querySelector( '[data-plan-status]' );
    let CurrentKey = '';

    function FormatMoney( Value ) {
        return `$${ Value.toFixed( 2 ) }`;
    }

    function Describe( Plan ) {
        return {
            Price: FormatMoney( Plan.Price ),
            Days: `${ Plan.Days } days`,
            Daily: FormatMoney( Math.round( ( Plan.Price / Plan.Days ) * 100 ) / 100 ),
            Saving: Plan.Saving || ''
        };
    }

    function CreateLine( Texts, State ) {
        const Line = Element( 'span', 'SummaryText' );
        Line.dataset.state = State;
        Line.append( Element( 'strong', '', Texts.Price ), ' for ', Element( 'strong', '', Texts.Days ), ', about ', Element( 'strong', '', Texts.Daily ), ' a day' );
        if ( Texts.Saving )
            Line.append( ', ', Element( 'strong', 'SummarySave', Texts.Saving ) );
        return Line;
    }

    function ShowSummary( Texts, Instant ) {
        const Current = Summary.querySelector( '[data-state="current"]' );
        if ( Instant || !Current ) {
            Summary.replaceChildren( CreateLine( Texts, 'current' ) );
            return;
        }

        const Incoming = CreateLine( Texts, 'below' );
        Current.dataset.state = 'above';
        Current.setAttribute( 'aria-hidden', 'true' );
        Summary.append( Incoming );
        Incoming.getBoundingClientRect();
        Incoming.dataset.state = 'current';
        window.setTimeout( () => Current.remove(), 560 );
    }

    function SelectPlan( Key, Instant = false ) {
        const Plan = Plans[ Key ];
        if ( !Plan || Key === CurrentKey )
            return;

        CurrentKey = Key;
        Inputs.forEach( ( Input ) => Input.checked = Input.value === Key );
        const Texts = Describe( Plan );
        ShowSummary( Texts, Instant );
        if ( Instant )
            return;

        const Address = new URL( window.location.href );
        Address.searchParams.set( 'plan', Key );
        window.history.replaceState( window.history.state, '', Address );
        PlanStatus.textContent = `${ Plan.Name }: ${ Texts.Price } for ${ Texts.Days }, about ${ Texts.Daily } a day${ Texts.Saving ? `, ${ Texts.Saving }` : '' }.`;
    }

    Inputs.forEach( ( Input ) => Input.addEventListener( 'change', () => {
        if ( Input.checked )
            SelectPlan( Input.value );
    } ) );

    const Requested = new URLSearchParams( window.location.search ).get( 'plan' ) ?? '';
    SelectPlan( Object.hasOwn( Plans, Requested ) ? Requested : 'quarterly', true );
    requestAnimationFrame( () => requestAnimationFrame( () => Picker.dataset.state = 'ready' ) );
})();
