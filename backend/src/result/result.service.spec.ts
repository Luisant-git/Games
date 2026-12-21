import { ResultService } from './result.service';

describe('ResultService partial & exact win calculation', () => {
  const games = [
    {
      id: 7,
      betType: 'TRIPLE_DIGIT',
      board: 'ABC',
      ticket: 12,
      winningAmount: 5000,
      tripleDigitMatching: 5000,
      doubleDigitMatching: 100,
      singleDigitMatching: 0,
    },
    {
      id: 8,
      betType: 'TRIPLE_DIGIT',
      board: 'ABC',
      ticket: 30,
      winningAmount: 14000,
      tripleDigitMatching: 0,
      doubleDigitMatching: 500,
      singleDigitMatching: 50,
    },
    {
      id: 9,
      betType: 'FOUR_DIGIT',
      board: 'DABC',
      ticket: 100,
      winningAmount: 50000,
      tripleDigitMatching: 1000,
      doubleDigitMatching: 500,
      singleDigitMatching: 100,
    },
    {
      id: 10,
      betType: 'FOUR_DIGIT',
      board: 'abcd',
      ticket: 150,
      winningAmount: 500000,
      tripleDigitMatching: 1500,
      doubleDigitMatching: 750,
      singleDigitMatching: 500,
    },
  ];

  let service: ResultService;
  let prismaMock: any;
  let boards: any;

  beforeEach(() => {
    prismaMock = {
      game: {
        findUnique: jest.fn(({ where }) =>
          Promise.resolve(games.find((g) => g.id === where.id) || null),
        ),
        findMany: jest.fn(() => Promise.resolve(games)),
      },
    };
    service = new ResultService(prismaMock);
    // "17362" -> A=3, B=6, C=2, ABC=362, DABC=7362, ABCD=7362
    boards = (service as any).mapNumbersToBoards('17362');
  });

  it('awards exact, double-digit, and single-digit wins on TRIPLE_DIGIT', async () => {
    // Game 7: exact 5000, double 100, single 0
    expect(
      await service.calculateWinAmount(
        { gameId: 7, betType: 'TRIPLE_DIGIT', board: 'ABC', numbers: '[3,6,2]', qty: 2 },
        boards,
      ),
    ).toBe(10000);
    expect(
      await service.calculateWinAmount(
        { gameId: 7, betType: 'TRIPLE_DIGIT', board: 'ABC', numbers: '[5,6,2]', qty: 3 },
        boards,
      ),
    ).toBe(300);
    expect(
      await service.calculateWinAmount(
        { gameId: 7, betType: 'TRIPLE_DIGIT', board: 'ABC', numbers: '[5,1,2]', qty: 2 },
        boards,
      ),
    ).toBe(0);

    // Game 8: exact 14000, double 500, single 50
    expect(
      await service.calculateWinAmount(
        { gameId: 8, betType: 'TRIPLE_DIGIT', board: 'ABC', numbers: '[3,6,2]', qty: 1 },
        boards,
      ),
    ).toBe(14000);
    expect(
      await service.calculateWinAmount(
        { gameId: 8, betType: 'TRIPLE_DIGIT', board: 'ABC', numbers: '[9,6,2]', qty: 2 },
        boards,
      ),
    ).toBe(1000);
    expect(
      await service.calculateWinAmount(
        { gameId: 8, betType: 'TRIPLE_DIGIT', board: 'ABC', numbers: '[9,1,2]', qty: 3 },
        boards,
      ),
    ).toBe(150);

    // TRIPLE_DIGIT labeled with lowercase 'abcd' still resolves ABC (362)
    expect(
      await service.calculateWinAmount(
        { gameId: 8, betType: 'TRIPLE_DIGIT', board: 'abcd', numbers: '[9,6,2]', qty: 1 },
        boards,
      ),
    ).toBe(500);
  });

  it('awards exact, triple, double, and single-digit wins on FOUR_DIGIT (DABC & abcd)', async () => {
    // Game 9 (DABC): exact 50000, triple 1000, double 500, single 100
    expect(
      await service.calculateWinAmount(
        { gameId: 9, betType: 'FOUR_DIGIT', board: 'DABC', numbers: '[7,3,6,2]', qty: 1 },
        boards,
      ),
    ).toBe(50000);
    expect(
      await service.calculateWinAmount(
        { gameId: 9, betType: 'FOUR_DIGIT', board: 'DABC', numbers: '[1,3,6,2]', qty: 2 },
        boards,
      ),
    ).toBe(2000);
    expect(
      await service.calculateWinAmount(
        { gameId: 9, betType: 'FOUR_DIGIT', board: 'DABC', numbers: '[1,5,6,2]', qty: 1 },
        boards,
      ),
    ).toBe(500);
    expect(
      await service.calculateWinAmount(
        { gameId: 9, betType: 'FOUR_DIGIT', board: 'DABC', numbers: '[1,5,9,2]', qty: 3 },
        boards,
      ),
    ).toBe(300);

    // Game 10 (abcd): exact 500000, triple 1500, double 750, single 500
    expect(
      await service.calculateWinAmount(
        { gameId: 10, betType: 'FOUR_DIGIT', board: 'abcd', numbers: '[7,3,6,2]', qty: 1 },
        boards,
      ),
    ).toBe(500000);
    expect(
      await service.calculateWinAmount(
        { gameId: 10, betType: 'FOUR_DIGIT', board: 'abcd', numbers: '[4,3,6,2]', qty: 1 },
        boards,
      ),
    ).toBe(1500);
    expect(
      await service.calculateWinAmount(
        { gameId: 10, betType: 'FOUR_DIGIT', board: 'abcd', numbers: '[4,8,6,2]', qty: 1 },
        boards,
      ),
    ).toBe(750);
    expect(
      await service.calculateWinAmount(
        { gameId: 10, betType: 'FOUR_DIGIT', board: 'abcd', numbers: '[4,8,1,2]', qty: 1 },
        boards,
      ),
    ).toBe(500);
    expect(
      await service.calculateWinAmount(
        { gameId: 10, betType: 'FOUR_DIGIT', board: 'abcd', numbers: '[4,8,1,9]', qty: 1 },
        boards,
      ),
    ).toBe(0);
  });
});
