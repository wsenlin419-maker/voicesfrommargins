import studio from '../magazine-studio.html';
import {handle} from './worker.mjs';
export default {fetch(request,env){return handle(request,env,studio);}};
