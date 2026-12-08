import studio from '../magazine-studio.html';
import site from '../index.html';
import reader from '../assets/magazine.js';
import styles from '../assets/magazine.css';
import {handle} from './worker.mjs';
export default {fetch(request,env,ctx){return handle(request,env,studio,(input,init)=>globalThis.fetch(input,init),ctx,{reader,styles,site});}};
