import Library from './pages/Library';import {LibraryProvider} from './LibraryData';import {ExternalPage} from './ExternalModule';
import {JournalProvider} from './Journal';import {JournalArchive} from './ModuleView';import {ModuleDetail} from './FeatureModules';import './journal.css';
import type {RouteObject} from 'react-router';import {Navigate} from 'react-router';import Shell from './Shell';import Home,{Editor} from './pages/Home';import Terra from './pages/Terra';
export const routes:RouteObject[]=[{element:<JournalProvider><LibraryProvider><Shell/></LibraryProvider></JournalProvider>,children:[{index:true,element:<Home/>},{path:'new',element:<Editor key="new"/>},{path:'edit/:id',element:<Editor key="edit"/>},{path:'library',element:<Library/>},{path:'installed/:id',element:<ExternalPage/>},{path:'terra',element:<Terra/>},{path:'archive',element:<JournalArchive/>},{path:'widget/:gid/:cid',element:<CustomDetail/>},{path:'module/:id/:m',element:<ModuleDetail/>},{path:'*',element:<Navigate replace to="/"/>}]}];
import './refinements.css';
import './everyday.css';
import {CustomDetail} from './pages/Dashboard';
