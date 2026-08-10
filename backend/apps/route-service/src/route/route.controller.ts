//Couche présentation
import { Controller, Post, Body, HttpCode } from '@nestjs/common';
import { RouteService }   from './route.service';
import { RouteInputDto }  from './dto/route-input.dto';

@Controller('route')
export class RouteController {
  constructor(private readonly routeService: RouteService) {}

  @Post('calculate')
  @HttpCode(200)
  async calculate(@Body() dto: RouteInputDto) {
    return this.routeService.calculate(dto);
  }
}