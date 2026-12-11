// Les suites lourdes (prerendu, build) tournent en parallele : le delai par defaut de findBy/waitFor (1 s)
// provoquait des echecs aleatoires sous charge. 5 s reste court pour un vrai bug.
import { configure } from '@testing-library/react';

configure({ asyncUtilTimeout: 5000 });
