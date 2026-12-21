import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateResultDto } from './dto/create-result.dto';

@Injectable()
export class ResultService {
  constructor(private prisma: PrismaService) {}

  async create(createResultDto: CreateResultDto) {
    return this.prisma.result.create({
      data: {
        ...createResultDto,
        date: new Date(createResultDto.date),
      },
    });
  }

  async findAll() {
    const results = await this.prisma.result.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return this.enrichResults(results);
  }

  async findPublished() {
    const results = await this.prisma.result.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: 'desc' },
    });

    return this.enrichResults(results);
  }

  private async enrichResults(results: any[]) {

    return Promise.all(
      results.map(async (result) => {
        // Convert 12-hour format to 24-hour for matching
        const convertTo24Hour = (time12: string) => {
          const [time, period] = time12.split(' ');
          let [hours, minutes] = time.split(':');
          let hour = parseInt(hours);
          
          if (period === 'PM' && hour !== 12) {
            hour += 12;
          } else if (period === 'AM' && hour === 12) {
            hour = 0;
          }
          
          return `${hour.toString().padStart(2, '0')}:${minutes}`;
        };

        const time24 = convertTo24Hour(result.time);
        
        // Get all showtimes to match
        const allShowtimes = await this.prisma.showTime.findMany({
          include: {
            timing: {
              include: {
                category: true,
              },
            },
          },
        });
        
        // Find matching showtime
        const showtime = allShowtimes.find(st => st.showTime === time24) || null;

        return {
          ...result,
          boards: result.numbers.length === 5 ? this.mapNumbersToBoards(result.numbers) : null,
          category: showtime?.timing?.category?.name || null,
        };
      }),
    );
  }

  private mapNumbersToBoards(numbers: string) {
    if (numbers.length !== 5) {
      throw new BadRequestException('Numbers must be a 5-digit string');
    }

    //example: "17362" -> A=3, B=6, C=2, AB=36, AC=32, BC=62, ABC=362, ABCD=7362

    const [, a, b, c, d] = numbers.split('');

    return {
      A: b,
      B: c,
      C: d,
      AB: b + c,
      AC: b + d,
      BC: c + d,
      ABC: b + c + d,
      ABCD: a + b + c + d,
      DABC: a + b + c + d,
    };
  }

  async analyzeOptimalResult(showTime: string) {
    // Get all game history for the specific show time
    const gameHistories = await this.prisma.gameHistory.findMany({
      where: {
        showTime: new Date(showTime),
      },
      include: {
        gameplay: true,
        player: {
          select: { username: true },
        },
      },
    });

    if (gameHistories.length === 0) {
      return { message: 'No games found for this show time' };
    }

    let maxProfit = -Infinity;
    let optimalNumber = '';
    let analysis: Array<{
      number: string;
      boards: any;
      profit: number;
      totalBetAmount: number;
      totalWinAmount: number;
      winningBets: number;
      totalBets: number;
      winRate: string | number;
    }> = [];

    const allGames = await this.prisma.game.findMany();
    const gameMap = new Map(allGames.map((g) => [g.id, g]));

    for (let num = 11111; num < 100000; num++) {
      const fiveDigitNumber = num.toString();

      // Skip numbers containing zeros
      if (fiveDigitNumber.includes('0')) {
        continue;
      }

      const boards = this.mapNumbersToBoards(fiveDigitNumber);

      let totalProfit = 0;
      let totalBetAmount = 0;
      let totalWinAmount = 0;
      let winningBets = 0;
      let totalBets = 0;

      for (const history of gameHistories) {
        for (const gameplay of history.gameplay) {
          totalBets++;
          totalBetAmount += gameplay.amount;

          const winAmount = await this.calculateWinAmount(
            gameplay,
            boards,
            gameMap,
          );

          if (winAmount > 0) {
            winningBets++;
            totalWinAmount += winAmount;
            totalProfit -= winAmount; // Loss for house
          } else {
            totalProfit += gameplay.amount; // Profit for house
          }
        }
      }

      if (totalProfit > maxProfit) {
        maxProfit = totalProfit;
        optimalNumber = fiveDigitNumber;
      }

      analysis.push({
        number: fiveDigitNumber,
        boards,
        profit: totalProfit,
        totalBetAmount,
        totalWinAmount,
        winningBets,
        totalBets,
        winRate:
          totalBets > 0 ? ((winningBets / totalBets) * 100).toFixed(2) : 0,
      });
    }

    analysis.sort((a, b) => b.profit - a.profit);
    const topResults = analysis.slice(0, 5);

    return {
      optimalNumber,
      maxProfit,
      boards: this.mapNumbersToBoards(optimalNumber),
      topResults,
      summary: {
        totalGameHistories: gameHistories.length,
        totalBets: analysis[0]?.totalBets || 0,
        analysisComplete: true,
      },
    };
  }

  private parseBetNumbers(numbers: any): string[] {
    try {
      if (typeof numbers === 'string') {
        try {
          const parsed = JSON.parse(numbers);
          return Array.isArray(parsed)
            ? parsed.map((n) => n.toString())
            : [parsed.toString()];
        } catch {
          return [numbers];
        }
      }
      if (Array.isArray(numbers)) {
        return numbers.map((n) => n.toString());
      }
      return [numbers.toString()];
    } catch {
      return [String(numbers ?? '')];
    }
  }

  private getWinningNumber(gameplay: any, boards: any): string | undefined {
    const { board, betType } = gameplay;
    if (!boards) return undefined;

    if (betType === 'TRIPLE_DIGIT') {
      return boards.ABC;
    }
    if (betType === 'FOUR_DIGIT') {
      const normalized = board?.toString().toUpperCase();
      return boards[board] ?? boards[normalized] ?? boards.DABC ?? boards.ABCD;
    }
    return boards[board] ?? boards[board?.toString().toUpperCase()];
  }

  async calculateWinAmount(
    gameplay: any,
    boards: any,
    gameMap?: Map<number, any>,
  ): Promise<number> {
    const { gameId, qty, betType, numbers } = gameplay;

    const game = gameMap
      ? gameMap.get(gameId)
      : await this.prisma.game.findUnique({ where: { id: gameId } });
    if (!game) return 0;

    const winningNumber = this.getWinningNumber(gameplay, boards);
    if (!winningNumber) return 0;

    const betNumbers = this.parseBetNumbers(numbers);
    const winNum = winningNumber.toString();

    if (betType === 'TRIPLE_DIGIT' || betType === 'FOUR_DIGIT') {
      const betNum = betNumbers.join('');

      if (betNum === winNum) {
        return (game.winningAmount || 0) * qty;
      }

      if (betType === 'TRIPLE_DIGIT') {
        if (betNum.slice(-2) === winNum.slice(-2)) {
          return (game.doubleDigitMatching || 0) * qty;
        }
        if (betNum.slice(-1) === winNum.slice(-1)) {
          return (game.singleDigitMatching || 0) * qty;
        }
        return 0;
      }

      // FOUR_DIGIT partial matches: last 3 -> last 2 -> last 1
      if (betNum.slice(-3) === winNum.slice(-3)) {
        return (game.tripleDigitMatching || 0) * qty;
      }
      if (betNum.slice(-2) === winNum.slice(-2)) {
        return (game.doubleDigitMatching || 0) * qty;
      }
      if (betNum.slice(-1) === winNum.slice(-1)) {
        return (game.singleDigitMatching || 0) * qty;
      }
      return 0;
    }

    const isExactMatch = betNumbers.some((betNum) => betNum.toString() === winNum);
    return isExactMatch ? (game.winningAmount || 0) * qty : 0;
  }

  async publishResult(id: number) {
    const result = await this.prisma.result.findUnique({ where: { id } });
    if (!result) {
      throw new BadRequestException('Result not found');
    }

    if (result.isPublished) {
      throw new BadRequestException('Result already published');
    }

    // Check if another result is already published for the same date and time
    const existingPublished = await this.prisma.result.findFirst({
      where: {
        date: result.date,
        time: result.time,
        isPublished: true,
        id: { not: id },
      },
    });

    if (existingPublished) {
      throw new BadRequestException(
        'A result is already published for this date and time',
      );
    }

    const boards = this.mapNumbersToBoards(result.numbers);

    const resultDate = new Date(result.date);
    const startOfDay = new Date(
      resultDate.getFullYear(),
      resultDate.getMonth(),
      resultDate.getDate(),
    );
    const endOfDay = new Date(
      resultDate.getFullYear(),
      resultDate.getMonth(),
      resultDate.getDate() + 1,
    );

    // Convert 12-hour format to 24-hour for matching
    const convertTo24Hour = (time12: string) => {
      const [time, period] = time12.split(' ');
      let [hours, minutes] = time.split(':');
      let hour = parseInt(hours);
      
      if (period === 'PM' && hour !== 12) {
        hour += 12;
      } else if (period === 'AM' && hour === 12) {
        hour = 0;
      }
      
      return `${hour.toString().padStart(2, '0')}:${minutes}`;
    };

    const time24 = convertTo24Hour(result.time);

    const showtime = await this.prisma.showTime.findFirst({
      where: {
        showTime: time24,
      },
    });

    if (!showtime) {
      throw new BadRequestException(`Showtime not found for this result time: ${result.time} (${time24})`);
    }

    const gameHistories = await this.prisma.gameHistory.findMany({
      where: {
        showtimeId: showtime.id,
        showTime: {
          gte: startOfDay,
          lt: endOfDay,
        },
      },
      include: {
        gameplay: true,
      },
    });
    console.log('RESULT-DATE', result.date);

    console.log('game-histories', gameHistories);

    const allGames = await this.prisma.game.findMany();
    const gameMap = new Map(allGames.map((g) => [g.id, g]));

    for (const history of gameHistories) {
      let totalWinAmount = 0;

      for (const gameplay of history.gameplay) {
        const winAmount = await this.calculateWinAmount(
          gameplay,
          boards,
          gameMap,
        );

        if (winAmount > 0) {
          // Update gameplay with win amount
          await this.prisma.gamePlay.update({
            where: { id: gameplay.id },
            data: { winAmount },
          });

          totalWinAmount += winAmount;
        }
      }

      // Update game history with total win amount and win status
      await this.prisma.gameHistory.update({
        where: { id: history.id },
        data: {
          totalWinAmount,
          isWon: totalWinAmount > 0,
        },
      });

      // Update wallets based on win/loss
      if (totalWinAmount > 0) {
        // Player/Agent wins - add to their wallet
        if (history.playerId) {
          await this.prisma.playerWallet.update({
            where: { playerId: history.playerId },
            data: { balance: { increment: totalWinAmount } },
          });
        } else if (history.agentId) {
          await this.prisma.agentWallet.update({
            where: { agentId: history.agentId },
            data: { balance: { increment: totalWinAmount } },
          });
        }
      } else {
        // Agent wins - add bet amount minus commission to agent wallet (commission already added during gameplay)
        const totalBetAmount = history.gameplay.reduce(
          (sum, gameplay) => sum + gameplay.amount,
          0,
        );
        const netAmountForAgent =
          totalBetAmount - (history.agentCommission || 0);
        console.log(
          `Agent wins: Total bet ₹${totalBetAmount}, Commission already paid ₹${history.agentCommission || 0}, Net amount ₹${netAmountForAgent}`,
        );

        if (history.agentId && netAmountForAgent > 0) {
          await this.prisma.agentWallet.update({
            where: { agentId: history.agentId },
            data: { balance: { increment: netAmountForAgent } },
          });
        }
      }
    }

    // Mark result as published
    const updatedResult = await this.prisma.result.update({
      where: { id },
      data: { isPublished: true },
    });

    return {
      message: 'Result published successfully',
      result: { ...updatedResult, boards },
      affectedGameHistories: gameHistories.length,
    };
  }
}
